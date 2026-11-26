import { OPEN_METEO_AIR_QUALITY_URL, OPEN_METEO_GEOCODING_URL } from '../config/constants.js';
import { calculatePm25HealthEquivalents, getAqiCategory, pm25ToUsAqi } from '../utils/aqi.js';
import { TtlCache } from '../utils/cache.js';
import { UpstreamError } from '../utils/errors.js';

async function fetchJsonWithTimeout(url, timeoutMs, fetchFn = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new UpstreamError(`Upstream air quality provider returned HTTP ${response.status}.`);
    }
    return await response.json();
  } catch (err) {
    if (err instanceof UpstreamError) {
      throw err;
    }
    const msg =
      err?.name === 'AbortError'
        ? 'Air quality lookup timed out. Please use manual AQI entry.'
        : 'Unable to reach live air quality service. Please use manual AQI entry.';
    throw new UpstreamError(msg);
  } finally {
    clearTimeout(timer);
  }
}

function formatGeocodeResults(rawResults) {
  return rawResults.map((item) => {
    const parts = [item.name, item.admin1, item.country].filter(Boolean);
    return {
      name: item.name,
      admin1: item.admin1 || '',
      country: item.country || '',
      latitude: Number(item.latitude),
      longitude: Number(item.longitude),
      label: parts.join(', '),
    };
  });
}

function normaliseAirMetrics(current) {
  const pm25 = Number(current.pm2_5 ?? 0);
  const pm10 = current.pm10 !== undefined && current.pm10 !== null ? Number(current.pm10) : null;
  const usAqi =
    current.us_aqi !== undefined && current.us_aqi !== null
      ? Math.round(Number(current.us_aqi))
      : pm25ToUsAqi(pm25);
  const europeanAqi =
    current.european_aqi !== undefined && current.european_aqi !== null
      ? Math.round(Number(current.european_aqi))
      : null;

  return {
    pm25: Math.round(pm25 * 10) / 10,
    pm10: pm10 !== null ? Math.round(pm10 * 10) / 10 : null,
    usAqi,
    europeanAqi,
    category: getAqiCategory(usAqi),
    ...calculatePm25HealthEquivalents(pm25),
    observedAt: current.time || new Date().toISOString(),
    source: 'open-meteo',
    cached: false,
  };
}

/**
 * Creates an AirQualityService backed by Open-Meteo APIs and bounded TTL caching.
 *
 * @param {object} options Service options.
 * @returns {object} AirQualityService instance.
 */
export function createAirQualityService({
  timeoutMs,
  airCacheTtlMs,
  geocodeCacheTtlMs,
  fetchFn = fetch,
}) {
  const geocodeCache = new TtlCache({ defaultTtlMs: geocodeCacheTtlMs });
  const airCache = new TtlCache({ defaultTtlMs: airCacheTtlMs });

  async function searchCities(query) {
    const cacheKey = query.toLowerCase();
    const cached = geocodeCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const url = new URL(OPEN_METEO_GEOCODING_URL);
    url.searchParams.set('name', query);
    url.searchParams.set('count', '6');
    url.searchParams.set('language', 'en');
    url.searchParams.set('format', 'json');

    const payload = await fetchJsonWithTimeout(url.toString(), timeoutMs, fetchFn);
    const formatted = formatGeocodeResults(Array.isArray(payload?.results) ? payload.results : []);
    geocodeCache.set(cacheKey, formatted);
    return formatted;
  }

  async function getAirByCoordinates({
    latitude,
    longitude,
    name = 'Selected Location',
    country = '',
  }) {
    const location = {
      name,
      ...(country ? { country } : {}),
      latitude: Number(latitude),
      longitude: Number(longitude),
    };
    const cacheKey = `${Number(latitude).toFixed(2)},${Number(longitude).toFixed(2)}`;
    const cached = airCache.get(cacheKey);
    if (cached) {
      return { location, air: { ...cached.air, cached: true } };
    }

    const url = new URL(OPEN_METEO_AIR_QUALITY_URL);
    url.searchParams.set('latitude', String(latitude));
    url.searchParams.set('longitude', String(longitude));
    url.searchParams.set('current', 'pm10,pm2_5,us_aqi,european_aqi');
    url.searchParams.set('timezone', 'auto');

    const payload = await fetchJsonWithTimeout(url.toString(), timeoutMs, fetchFn);
    const current = payload?.current;
    if (!current || (current.pm2_5 === undefined && current.us_aqi === undefined)) {
      throw new UpstreamError('Air quality readings are currently unavailable for this location.');
    }

    const air = normaliseAirMetrics(current);
    airCache.set(cacheKey, { air });
    return { location, air };
  }

  async function getAirByCity(city) {
    const matches = await searchCities(city);
    if (matches.length === 0) {
      throw new UpstreamError(
        `No matching city found for "${city}". Try another name or manual AQI.`
      );
    }
    const best = matches[0];
    return getAirByCoordinates(best);
  }

  return {
    searchCities,
    getAirByCoordinates,
    getAirByCity,
    clearCache() {
      geocodeCache.clear();
      airCache.clear();
    },
  };
}
