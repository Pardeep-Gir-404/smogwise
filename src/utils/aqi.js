import { AQI_CATEGORIES, HEALTH_METRICS, PM25_EPA_BREAKPOINTS } from '../config/constants.js';

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Converts PM2.5 concentration (ug/m3) to US EPA AQI using piecewise linear interpolation.
 *
 * @param {number} pm25 PM2.5 concentration in ug/m3.
 * @returns {number} Integer US AQI value (0..500).
 */
export function pm25ToUsAqi(pm25) {
  if (typeof pm25 !== 'number' || !Number.isFinite(pm25) || pm25 < 0) {
    throw new RangeError('PM2.5 must be a non-negative finite number.');
  }

  const truncated = Math.floor(Math.min(pm25, 500.4) * 10) / 10;
  for (const bp of PM25_EPA_BREAKPOINTS) {
    if (truncated <= bp.cHigh) {
      const aqi = ((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (truncated - bp.cLow) + bp.iLow;
      return Math.round(aqi);
    }
  }
  return HEALTH_METRICS.MAX_US_AQI;
}

/**
 * Converts US EPA AQI back to an approximate PM2.5 concentration (ug/m3).
 *
 * @param {number} usAqi US AQI value (0..500).
 * @returns {number} Estimated PM2.5 in ug/m3 rounded to 1 decimal place.
 */
export function usAqiToPm25(usAqi) {
  if (typeof usAqi !== 'number' || !Number.isFinite(usAqi) || usAqi < 0) {
    throw new RangeError('US AQI must be a non-negative finite number.');
  }

  const clamped = Math.min(Math.round(usAqi), HEALTH_METRICS.MAX_US_AQI);
  for (const bp of PM25_EPA_BREAKPOINTS) {
    if (clamped <= bp.iHigh) {
      const pm25 = ((clamped - bp.iLow) / (bp.iHigh - bp.iLow)) * (bp.cHigh - bp.cLow) + bp.cLow;
      return roundTo(pm25, 1);
    }
  }
  return 500.4;
}

/**
 * Maps a numeric US AQI value to its Smogwise category metadata (color, icon, label, meaning).
 *
 * @param {number} usAqi US AQI value.
 * @returns {object} Category descriptor.
 */
export function getAqiCategory(usAqi) {
  const safeAqi = Number.isFinite(usAqi) ? Math.max(0, Math.round(usAqi)) : 0;
  for (const category of AQI_CATEGORIES) {
    if (safeAqi >= category.min && safeAqi <= category.max) {
      return { ...category };
    }
  }
  return { ...AQI_CATEGORIES[AQI_CATEGORIES.length - 1] };
}

/**
 * Calculates daily cigarette-equivalent exposure and WHO guideline multiples from PM2.5.
 *
 * @param {number} pm25 PM2.5 concentration in ug/m3.
 * @returns {{ cigarettesPerDay: number, whoAnnualMultiple: number, whoDailyMultiple: number }}
 */
export function calculatePm25HealthEquivalents(pm25) {
  const safePm25 = Math.max(0, Number(pm25) || 0);
  return {
    cigarettesPerDay: roundTo(safePm25 / HEALTH_METRICS.PM25_PER_CIGARETTE_UG_M3, 2),
    whoAnnualMultiple: roundTo(safePm25 / HEALTH_METRICS.WHO_ANNUAL_PM25_UG_M3, 1),
    whoDailyMultiple: roundTo(safePm25 / HEALTH_METRICS.WHO_DAILY_PM25_UG_M3, 1),
  };
}
