import fs from 'node:fs';
import path from 'node:path';
import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { buildPlanPrompt } from '../../src/prompts/smogPrompts.js';
import { logger } from '../../src/utils/logger.js';

describe('Privacy headers, minimal AI payload, and zero logging/persistence', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.restoreAllMocks();
  });

  test('sets Referrer-Policy: no-referrer and Permissions-Policy headers', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['permissions-policy']).toContain('geolocation=()');
  });

  test('logger redacts user inputs and API keys and never writes them to stdout/stderr', () => {
    process.env.NODE_ENV = 'development';
    const stdoutSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);

    logger.info('Event', {
      apiKey: 'AIza-secret-123',
      message: 'My child has sensitive breathing',
      notes: 'Flat 4B near highway',
      profile: { hasChildren: true },
      port: 8080,
    });
    logger.warn('Warn', { city: 'SecretTown', ok: true });
    logger.error('Err', ['ignored']);

    const out = stdoutSpy.mock.calls.map((c) => c[0]).join('');
    const err = stderrSpy.mock.calls.map((c) => c[0]).join('');

    expect(out).not.toContain('AIza-secret-123');
    expect(out).not.toContain('My child has sensitive breathing');
    expect(out).not.toContain('Flat 4B');
    expect(out).toContain('[REDACTED]');
    expect(out).toContain('8080');
    expect(err).not.toContain('SecretTown');
    expect(err).toContain('[REDACTED]');
  });

  test('buildPlanPrompt sends only minimal selected flags (omits unselected flags, lat, lon, country, householdSize)', () => {
    const prompt = buildPlanPrompt({
      location: { name: 'Delhi', country: 'India', latitude: 28.65, longitude: 77.23 },
      air: { pm25: 150, usAqi: 201 },
      profile: {
        householdSize: 7,
        hasChildren: true,
        hasInfant: false,
        hasElderly: false,
        hasPets: false,
        hasWinterHeating: false,
        hasSensitiveBreathing: false,
        hasHeartOrBpSensitivity: false,
        hasAllergyProne: false,
        nearBusyRoad: false,
        nearConstructionOrIndustry: false,
        nearWasteBurning: false,
        kitchenWithoutChimney: false,
        workOrExerciseOutdoors: false,
        twoWheelerOrOpenCommute: false,
        commuteMode: 'public_transit',
        commuteKmPerDay: 14,
        cookingFuel: 'lpg',
        homeType: 'apartment',
        hasPurifier: false,
        budgetLevel: 'low',
        notes: '',
      },
      language: 'en',
    });

    expect(prompt).toContain('Delhi');
    expect(prompt).toContain('children at home');
    expect(prompt).not.toContain('pets at home');
    expect(prompt).not.toContain('28.65');
    expect(prompt).not.toContain('77.23');
    expect(prompt).not.toContain('India');
    expect(prompt).not.toContain('Household Size');
  });

  test('POST /api/plan and /api/chat do not log user inputs or persist files to disk', async () => {
    process.env.NODE_ENV = 'development';
    const stdoutSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);

    const mockGeminiClient = {
      models: {
        generateContent: jest.fn().mockRejectedValue(new Error('Simulated failure')),
      },
    };
    const app = createApp({ geminiClient: mockGeminiClient });

    const sentinelNote = 'SENTINEL_PRIVATE_NOTE_XYZ';
    const sentinelChat = 'SENTINEL_PRIVATE_CHAT_ABC';
    const beforeFiles = fs.readdirSync(path.resolve('.'));

    const planRes = await request(app)
      .post('/api/plan')
      .send({
        location: { name: 'Delhi' },
        air: { pm25: 140 },
        profile: { hasChildren: true, notes: sentinelNote },
        stream: false,
      });
    expect(planRes.status).toBe(200);

    const chatRes = await request(app)
      .post('/api/chat')
      .send({
        message: sentinelChat,
        context: { location: { name: 'Delhi' }, air: { pm25: 140 }, profile: {} },
      });
    expect(chatRes.status).toBe(200);

    const afterFiles = fs.readdirSync(path.resolve('.'));
    expect(afterFiles).toEqual(beforeFiles);

    const allLogs =
      stdoutSpy.mock.calls.map((c) => c[0]).join('') +
      stderrSpy.mock.calls.map((c) => c[0]).join('');
    expect(allLogs).not.toContain(sentinelNote);
    expect(allLogs).not.toContain(sentinelChat);
  });
});
