import { SUSTAINABLE_ALTERNATIVES } from '../config/constants.js';
import { calculatePm25HealthEquivalents, getAqiCategory } from '../utils/aqi.js';

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Computes cigarette-equivalent exposure, WHO guideline multiples, and hedged CO2 savings
 * for chosen household sustainable alternatives.
 *
 * @param {object} params Validated impact parameters.
 * @param {number} params.pm25 PM2.5 concentration in ug/m3.
 * @param {number} params.usAqi US AQI value.
 * @param {Array<string>} params.alternatives Selected sustainable alternative IDs.
 * @param {number} params.commuteKmPerDay Daily two-way commute distance in km.
 * @param {number} params.householdSize Number of people in household.
 * @returns {object} Impact metrics, breakdown, and methodological caveats.
 */
export function calculateImpact({
  pm25,
  usAqi,
  alternatives = [],
  commuteKmPerDay = 12,
  householdSize = 4,
  profile = {},
}) {
  const health = calculatePm25HealthEquivalents(pm25);
  const category = getAqiCategory(usAqi);

  let annualCo2SavedKg = 0;
  const breakdown = [];
  const effectiveAlts = new Set(alternatives);
  if (profile.hasWinterHeating) {
    effectiveAlts.add('clean_heating_shift');
  }
  if (profile.nearWasteBurning) {
    effectiveAlts.add('no_waste_burning');
  }

  for (const id of effectiveAlts) {
    const spec = SUSTAINABLE_ALTERNATIVES[id];
    if (!spec) {
      continue;
    }

    let estimatedAnnualKg = spec.defaultAnnualKg;
    if (id === 'carpool_or_metro') {
      // Scale with daily commute km across ~250 workdays/year.
      estimatedAnnualKg = Math.round(commuteKmPerDay * 250 * spec.baseKgCo2PerKm);
    } else if (id === 'work_from_home_2days') {
      // 2 days/week (~100 days/year) of avoided commute.
      estimatedAnnualKg = Math.round(commuteKmPerDay * 100 * spec.baseKgCo2PerKm);
    } else if (id === 'clean_cooking_shift') {
      // Modest scaling with household size around a 4-person baseline.
      const factor = Math.min(2, Math.max(0.5, householdSize / 4));
      estimatedAnnualKg = Math.round(spec.defaultAnnualKg * factor);
    }

    annualCo2SavedKg += estimatedAnnualKg;
    breakdown.push({
      id: spec.id,
      label: spec.label,
      annualCo2SavedKg: estimatedAnnualKg,
      explanation: spec.explanation,
    });
  }

  return {
    pm25: roundTo(pm25, 1),
    usAqi,
    category,
    cigarettesPerDay: health.cigarettesPerDay,
    whoAnnualMultiple: health.whoAnnualMultiple,
    whoDailyMultiple: health.whoDailyMultiple,
    annualCo2SavedKg: Math.round(annualCo2SavedKg),
    monthlyCo2SavedKg: roundTo(annualCo2SavedKg / 12, 1),
    breakdown,
    caveats: [
      'Cigarette equivalence uses the Berkeley Earth approximation (~22 ug/m3 PM2.5 per 1 cigarette/day) for communication; actual health risk depends on exposure duration and pre-existing conditions.',
      'WHO 2021 Air Quality Guidelines recommend <= 5 ug/m3 annual mean and <= 15 ug/m3 24-hour mean for PM2.5.',
      'CO2 savings are hedged planning estimates based on typical urban fuel emission factors and vary by vehicle occupancy, grid mix, and stove efficiency.',
    ],
  };
}
