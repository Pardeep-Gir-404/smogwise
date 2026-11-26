import request from 'supertest';
import { createApp } from '../../src/app.js';

describe('Security, rate limiting, and error middleware', () => {
  test('sets strict Helmet CSP headers and hides X-Powered-By', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('enforces CORS allow-list for disallowed origins', async () => {
    const app = createApp({
      config: {
        port: 8080,
        nodeEnv: 'test',
        isProduction: false,
        geminiApiKey: '',
        geminiModel: 'gemini-2.5-flash',
        allowedOrigins: ['https://smogwise.example.com'],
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

    const blocked = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CORS_FORBIDDEN');
    expect(blocked.body.error).not.toHaveProperty('stack');
  });

  test('enforces rate limiting, JSON syntax errors, unknown API routes, and payload limits', async () => {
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
        rateLimitGeneralMax: 3,
        rateLimitAiMax: 2,
      },
    });

    const notFound = await request(app).get('/api/does-not-exist');
    expect(notFound.status).toBe(404);

    const badJson = await request(app)
      .post('/api/impact')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');

    const oversized = await request(app)
      .post('/api/impact')
      .send({ pm25: 100, extra: 'x'.repeat(40000) });
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    const ok1 = await request(app).get('/api/health');
    const ok2 = await request(app).get('/api/health');
    expect(ok1.status).toBe(200);
    expect(ok2.status).toBe(200);

    // 4th request reaching /api generalLimiter exceeds max=3
    const rateLimited = await request(app).get('/api/health');
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
