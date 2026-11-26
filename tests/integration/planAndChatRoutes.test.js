import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';

const validPlanBody = {
  location: { name: 'Delhi', country: 'India' },
  air: { pm25: 175, usAqi: 225 },
  profile: {
    householdSize: 4,
    hasChildren: true,
    hasElderly: false,
    hasRespiratoryOrHeartCondition: true,
    hasPregnancy: false,
    hasOutdoorWorkers: false,
    commuteMode: 'car_petrol_diesel',
    commuteKmPerDay: 15,
    cookingFuel: 'lpg',
    homeType: 'apartment',
    hasPurifier: false,
    budgetLevel: 'low',
    notes: 'School starts 7:30 AM',
  },
  language: 'en',
};

describe('Plan and Chat API routes', () => {
  test('POST /api/plan works with no GEMINI_API_KEY (JSON fallback) and SSE streaming', async () => {
    const app = createApp();

    const jsonRes = await request(app)
      .post('/api/plan')
      .send({ ...validPlanBody, stream: false });
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.source).toBe('fallback');
    expect(jsonRes.body.planText).toContain('Impact:');

    const sseRes = await request(app)
      .post('/api/plan')
      .set('Accept', 'text/event-stream')
      .send({ ...validPlanBody, stream: true });
    expect(sseRes.status).toBe(200);
    expect(sseRes.headers['content-type']).toContain('text/event-stream');
    expect(sseRes.text).toContain('event: chunk');
    expect(sseRes.text).toContain('event: done');
  });

  test('POST /api/plan and POST /api/chat use mocked Gemini client when configured', async () => {
    const mockGeminiClient = {
      models: {
        generateContent: jest
          .fn()
          .mockResolvedValueOnce({ text: '## 1. Routine\n- Stay inside\n  Impact: Cuts PM2.5.' })
          .mockResolvedValueOnce({ text: 'Wear an N95 outdoors. Impact: Blocks 95% particles.' }),
        generateContentStream: jest.fn(),
      },
    };

    const app = createApp({ geminiClient: mockGeminiClient });

    const planRes = await request(app)
      .post('/api/plan')
      .send({ ...validPlanBody, stream: false });
    expect(planRes.status).toBe(200);
    expect(planRes.body.source).toBe('gemini');
    expect(planRes.body.planText).toContain('Stay inside');

    const chatRes = await request(app)
      .post('/api/chat')
      .send({
        message: 'What mask should my child wear?',
        history: [{ role: 'user', content: 'Hello' }],
        context: {
          location: validPlanBody.location,
          air: validPlanBody.air,
          profile: validPlanBody.profile,
        },
        language: 'en',
      });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.source).toBe('gemini');
    expect(chatRes.body.reply).toContain('N95');
  });

  test('POST /api/plan and POST /api/chat reject invalid payloads with 400', async () => {
    const app = createApp();
    const badPlan = await request(app)
      .post('/api/plan')
      .send({ location: { name: 'X' } });
    expect(badPlan.status).toBe(400);

    const badChat = await request(app).post('/api/chat').send({ message: '' });
    expect(badChat.status).toBe(400);
  });
});
