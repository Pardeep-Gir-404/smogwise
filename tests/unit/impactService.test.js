import { calculateImpact } from '../../src/services/impactService.js';

describe('ImpactService', () => {
  test('calculates cigarette equivalent, WHO multiples, and CO2 savings for chosen alternatives', () => {
    const result = calculateImpact({
      pm25: 110,
      usAqi: 185,
      alternatives: [
        'carpool_or_metro',
        'clean_cooking_shift',
        'work_from_home_2days',
        'no_waste_burning',
      ],
      commuteKmPerDay: 20,
      householdSize: 4,
    });

    expect(result.cigarettesPerDay).toBe(5);
    expect(result.whoAnnualMultiple).toBe(22);
    expect(result.whoDailyMultiple).toBe(7.3);
    // 20 * 250 * 0.14 = 700, clean_cooking = 950, wfh = 20 * 100 * 0.17 = 340, no_waste = 180 => 2170
    expect(result.annualCo2SavedKg).toBe(2170);
    expect(result.monthlyCo2SavedKg).toBe(180.8);
    expect(result.breakdown).toHaveLength(4);
    expect(result.caveats.length).toBeGreaterThanOrEqual(3);
  });

  test('handles empty alternatives and auto-adds heating/waste actions from profile flags', () => {
    const result = calculateImpact({
      pm25: 22,
      usAqi: 72,
      alternatives: ['unknown_ignored'],
      profile: { hasWinterHeating: true, nearWasteBurning: true },
    });
    expect(result.cigarettesPerDay).toBe(1);
    expect(result.annualCo2SavedKg).toBe(700);
    expect(result.breakdown).toHaveLength(2);
  });
});
