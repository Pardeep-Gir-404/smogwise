import request from 'supertest';
import { createApp } from '../../src/app.js';

describe('Health and Impact API routes', () => {
  test('GET /api/health returns service status without leaking secrets', async () => {
    const app = createApp({
      config: {
        port: 8080,
        nodeEnv: 'test',
        isProduction: false,
        geminiApiKey: '',
        geminiModel: 'gemini-2.5-flash',
        allowedOrigins: ['http://localhost:8080'],
        upstreamTimeoutMs: 2000,
        geminiTimeoutMs: 2000,
        airCacheTtlMs: 60000,
        geocodeCacheTtlMs: 60000,
        aiCacheTtlMs: 60000,
        rateLimitWindowMs: 60000,
        rateLimitGeneralMax: 100,
        rateLimitAiMax: 20,
      },
    });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.geminiConfigured).toBe(false);
    expect(res.body).not.toHaveProperty('geminiApiKey');
  });

  test('POST /api/impact computes health equivalents and CO2 savings', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/impact')
      .send({
        pm25: 88,
        alternatives: ['carpool_or_metro', 'green_celebrations'],
        commuteKmPerDay: 10,
        householdSize: 4,
      });

    expect(res.status).toBe(200);
    expect(res.body.cigarettesPerDay).toBe(4);
    expect(res.body.whoAnnualMultiple).toBe(17.6);
    expect(res.body.annualCo2SavedKg).toBe(440);
    expect(res.body.breakdown).toHaveLength(2);
  });

  test('POST /api/impact returns 400 on invalid payload', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/impact')
      .send({ pm25: -50, alternatives: ['bad_option'] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
