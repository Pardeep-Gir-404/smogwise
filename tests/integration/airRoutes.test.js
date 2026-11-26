import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';

describe('Air Quality API routes', () => {
  test('GET /api/air/search returns geocoded city options', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            name: 'Delhi',
            admin1: 'Delhi',
            country: 'India',
            latitude: 28.65,
            longitude: 77.23,
          },
        ],
      }),
    });

    const app = createApp({ fetchFn: fetchMock });
    const res = await request(app).get('/api/air/search?q=Delhi');

    expect(res.status).toBe(200);
    expect(res.body.results).toHaveLength(1);
    expect(res.body.results[0].label).toBe('Delhi, Delhi, India');
  });

  test('GET /api/air returns live AQI by city and handles validation errors', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            { name: 'Lucknow', admin1: 'UP', country: 'India', latitude: 26.85, longitude: 80.95 },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            pm2_5: 132,
            pm10: 210,
            us_aqi: 190,
            european_aqi: 110,
            time: '2026-11-26T05:00',
          },
        }),
      });

    const app = createApp({ fetchFn: fetchMock });

    const badRes = await request(app).get('/api/air?city=a');
    expect(badRes.status).toBe(400);

    const okRes = await request(app).get('/api/air?city=Lucknow');
    expect(okRes.status).toBe(200);
    expect(okRes.body.location.name).toBe('Lucknow');
    expect(okRes.body.air.usAqi).toBe(190);
    expect(okRes.body.air.category.key).toBe('unhealthy');
  });

  test('GET /api/air returns 502 when upstream Open-Meteo fails', async () => {
    const fetchMock = jest.fn().mockRejectedValue(new Error('Network down'));
    const app = createApp({ fetchFn: fetchMock });

    const res = await request(app).get('/api/air?lat=28.6&lon=77.2&name=Delhi');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});
