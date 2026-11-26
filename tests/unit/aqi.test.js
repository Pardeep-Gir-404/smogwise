import {
  calculatePm25HealthEquivalents,
  getAqiCategory,
  pm25ToUsAqi,
  usAqiToPm25,
} from '../../src/utils/aqi.js';

describe('AQI & PM2.5 utilities', () => {
  test('converts PM2.5 across EPA breakpoints accurately', () => {
    expect(pm25ToUsAqi(0)).toBe(0);
    expect(pm25ToUsAqi(9.0)).toBe(50);
    expect(pm25ToUsAqi(35.4)).toBe(100);
    expect(pm25ToUsAqi(55.4)).toBe(150);
    expect(pm25ToUsAqi(125.4)).toBe(200);
    expect(pm25ToUsAqi(225.4)).toBe(300);
    expect(pm25ToUsAqi(500.4)).toBe(500);
    expect(pm25ToUsAqi(700)).toBe(500);
  });

  test('converts US AQI back to approximate PM2.5', () => {
    expect(usAqiToPm25(0)).toBe(0);
    expect(usAqiToPm25(50)).toBe(9);
    expect(usAqiToPm25(150)).toBe(55.4);
    expect(usAqiToPm25(300)).toBe(225.4);
    expect(usAqiToPm25(600)).toBe(500.4);
  });

  test('throws RangeError for negative or non-numeric inputs', () => {
    expect(() => pm25ToUsAqi(-1)).toThrow(RangeError);
    expect(() => pm25ToUsAqi(Number.NaN)).toThrow(RangeError);
    expect(() => usAqiToPm25(-5)).toThrow(RangeError);
    expect(() => usAqiToPm25('bad')).toThrow(RangeError);
  });

  test('maps AQI bands to category metadata with icon and meaning', () => {
    expect(getAqiCategory(25).key).toBe('good');
    expect(getAqiCategory(80).key).toBe('moderate');
    expect(getAqiCategory(130).key).toBe('sensitive');
    expect(getAqiCategory(185).key).toBe('unhealthy');
    expect(getAqiCategory(260).key).toBe('very_unhealthy');
    expect(getAqiCategory(410).key).toBe('hazardous');
    expect(getAqiCategory(999).key).toBe('hazardous');
    expect(getAqiCategory(Number.NaN).key).toBe('good');
  });

  test('computes cigarette equivalence and WHO multiples', () => {
    const metrics = calculatePm25HealthEquivalents(110);
    expect(metrics.cigarettesPerDay).toBe(5);
    expect(metrics.whoAnnualMultiple).toBe(22);
    expect(metrics.whoDailyMultiple).toBe(7.3);
  });
});
