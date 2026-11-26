import { jest } from '@jest/globals';
import { createAirQualityService } from '../../src/services/airQualityService.js';
import { UpstreamError } from '../../src/utils/errors.js';

describe('AirQualityService (mocked Open-Meteo)', () => {
  test('searches cities and caches results', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            name: 'Delhi',
            admin1: 'Delhi',
            country: 'India',
            latitude: 28.6519,
            longitude: 77.2315,
          },
        ],
      }),
    });

    const service = createAirQualityService({
      timeoutMs: 2000,
      airCacheTtlMs: 60000,
      geocodeCacheTtlMs: 60000,
      fetchFn: fetchMock,
    });

    const first = await service.searchCities('Delhi');
    const second = await service.searchCities('delhi');

    expect(first).toHaveLength(1);
    expect(first[0].label).toBe('Delhi, Delhi, India');
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('resolves city to coordinates, fetches AQI, and caches reading', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            { name: 'Patna', admin1: 'Bihar', country: 'India', latitude: 25.6, longitude: 85.1 },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            pm2_5: 155.2,
            pm10: 240.8,
            us_aqi: 205,
            european_aqi: 120,
            time: '2026-11-26T05:00',
          },
        }),
      });

    const service = createAirQualityService({
      timeoutMs: 2000,
      airCacheTtlMs: 60000,
      geocodeCacheTtlMs: 60000,
      fetchFn: fetchMock,
    });

    const res1 = await service.getAirByCity('Patna');
    expect(res1.location.name).toBe('Patna');
    expect(res1.air.usAqi).toBe(205);
    expect(res1.air.category.key).toBe('very_unhealthy');
    expect(res1.air.cached).toBe(false);

    const res2 = await service.getAirByCity('Patna');
    expect(res2.air.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    service.clearCache();
  });

  test('throws UpstreamError on missing city, HTTP errors, timeouts, or malformed payloads', async () => {
    const emptyGeoService = createAirQualityService({
      timeoutMs: 1000,
      airCacheTtlMs: 1000,
      geocodeCacheTtlMs: 1000,
      fetchFn: jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) }),
    });
    await expect(emptyGeoService.getAirByCity('NowhereCity')).rejects.toThrow(UpstreamError);

    const httpErrService = createAirQualityService({
      timeoutMs: 1000,
      airCacheTtlMs: 1000,
      geocodeCacheTtlMs: 1000,
      fetchFn: jest.fn().mockResolvedValue({ ok: false, status: 503 }),
    });
    await expect(httpErrService.searchCities('Delhi')).rejects.toThrow(UpstreamError);

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    const timeoutService = createAirQualityService({
      timeoutMs: 1000,
      airCacheTtlMs: 1000,
      geocodeCacheTtlMs: 1000,
      fetchFn: jest.fn().mockRejectedValue(abortErr),
    });
    await expect(
      timeoutService.getAirByCoordinates({ latitude: 28, longitude: 77 })
    ).rejects.toThrow('timed out');

    const malformedService = createAirQualityService({
      timeoutMs: 1000,
      airCacheTtlMs: 1000,
      geocodeCacheTtlMs: 1000,
      fetchFn: jest.fn().mockResolvedValue({ ok: true, json: async () => ({ current: {} }) }),
    });
    await expect(
      malformedService.getAirByCoordinates({ latitude: 28, longitude: 77 })
    ).rejects.toThrow(UpstreamError);

    const networkErrService = createAirQualityService({
      timeoutMs: 1000,
      airCacheTtlMs: 1000,
      geocodeCacheTtlMs: 1000,
      fetchFn: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    });
    await expect(networkErrService.searchCities('Delhi')).rejects.toThrow(UpstreamError);

    const computedAqiService = createAirQualityService({
      timeoutMs: 1000,
      airCacheTtlMs: 1000,
      geocodeCacheTtlMs: 1000,
      fetchFn: jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ current: { pm2_5: 35.4 } }),
      }),
    });
    const computed = await computedAqiService.getAirByCoordinates({ latitude: 28, longitude: 77 });
    expect(computed.air.usAqi).toBe(100);
    expect(computed.air.pm10).toBeNull();
  });
});
