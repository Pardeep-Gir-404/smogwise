export const APP_NAME = 'Smogwise';
export const APP_TAGLINE = 'Be smogwise: breathe smarter, every day.';

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi', 'pa']);
export const DEFAULT_LANGUAGE = 'en';

export const BODY_LIMIT = '32kb';
export const MAX_CACHE_ENTRIES = 250;

export const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const OPEN_METEO_AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

export const HEALTH_METRICS = Object.freeze({
  PM25_PER_CIGARETTE_UG_M3: 22,
  WHO_ANNUAL_PM25_UG_M3: 5,
  WHO_DAILY_PM25_UG_M3: 15,
  MAX_PM25_UG_M3: 1000,
  MAX_PM10_UG_M3: 2000,
  MAX_US_AQI: 500,
});

export const AQI_CATEGORIES = Object.freeze([
  {
    key: 'good',
    min: 0,
    max: 50,
    label: 'Good',
    color: '#1b7a3d',
    icon: 'leaf',
    meaning: 'Air quality is satisfactory with minimal risk for most households.',
  },
  {
    key: 'moderate',
    min: 51,
    max: 100,
    label: 'Moderate',
    color: '#9c7800',
    icon: 'cloud-sun',
    meaning: 'Acceptable air, though unusually sensitive people may feel mild irritation.',
  },
  {
    key: 'sensitive',
    min: 101,
    max: 150,
    label: 'Unhealthy for Sensitive Groups',
    color: '#c25400',
    icon: 'shield-alert',
    meaning:
      'Children, infants, older adults, and people with breathing or heart sensitivities face elevated risk.',
  },
  {
    key: 'unhealthy',
    min: 151,
    max: 200,
    label: 'Unhealthy',
    color: '#c41e3a',
    icon: 'mask-alert',
    meaning:
      'Everyone may experience respiratory irritation; sensitive groups should remain indoors with cleaner air.',
  },
  {
    key: 'very_unhealthy',
    min: 201,
    max: 300,
    label: 'Very Unhealthy',
    color: '#7a2785',
    icon: 'siren',
    meaning:
      'Health alert: high winter smog exposure; avoid outdoor exertion and seal indoor spaces carefully.',
  },
  {
    key: 'hazardous',
    min: 301,
    max: 500,
    label: 'Hazardous',
    color: '#7e0023',
    icon: 'octagon-alert',
    meaning:
      'Emergency conditions: serious acute health risks for all residents. Stay indoors and monitor symptoms.',
  },
]);

/**
 * US EPA PM2.5 (24-hr ug/m3) to AQI piecewise-linear breakpoints.
 */
export const PM25_EPA_BREAKPOINTS = Object.freeze([
  { cLow: 0.0, cHigh: 9.0, iLow: 0, iHigh: 50 },
  { cLow: 9.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
  { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
  { cLow: 55.5, cHigh: 125.4, iLow: 151, iHigh: 200 },
  { cLow: 125.5, cHigh: 225.4, iLow: 201, iHigh: 300 },
  { cLow: 225.5, cHigh: 325.4, iLow: 301, iHigh: 400 },
  { cLow: 325.5, cHigh: 500.4, iLow: 401, iHigh: 500 },
]);

export const COMMUTE_MODES = Object.freeze([
  'car_petrol_diesel',
  'two_wheeler',
  'public_transit',
  'walk_cycle',
  'wfh',
  'ev',
]);

export const COOKING_FUELS = Object.freeze([
  'lpg',
  'induction_electric',
  'biomass_wood_cowdung',
  'png',
]);

export const HOME_TYPES = Object.freeze([
  'apartment',
  'independent_house',
  'semi_open_home',
  'sealed_ac_home',
]);

export const BUDGET_LEVELS = Object.freeze(['low', 'medium', 'high']);

/**
 * Canonical 14 optional health & sensitivity profile flags grouped by category.
 */
export const HEALTH_SENSITIVITY_OPTIONS = Object.freeze([
  { key: 'hasChildren', group: 'household', label: 'children at home' },
  { key: 'hasInfant', group: 'household', label: 'infant or newborn at home' },
  { key: 'hasElderly', group: 'household', label: 'older adults (60+)' },
  { key: 'hasPets', group: 'household', label: 'pets at home' },
  {
    key: 'hasWinterHeating',
    group: 'household',
    label: 'winter heating at home (wood, coal or heater)',
  },
  {
    key: 'hasSensitiveBreathing',
    group: 'sensitivities',
    label: 'sensitive breathing (cough, wheeze, tight chest)',
  },
  {
    key: 'hasHeartOrBpSensitivity',
    group: 'sensitivities',
    label: 'heart or blood pressure sensitivity',
  },
  { key: 'hasAllergyProne', group: 'sensitivities', label: 'allergy-prone (sneezing, itchy eyes)' },
  { key: 'nearBusyRoad', group: 'surroundings', label: 'live near a busy road' },
  {
    key: 'nearConstructionOrIndustry',
    group: 'surroundings',
    label: 'live near construction or industry',
  },
  { key: 'nearWasteBurning', group: 'surroundings', label: 'waste or garbage burning nearby' },
  {
    key: 'kitchenWithoutChimney',
    group: 'surroundings',
    label: 'kitchen without chimney or exhaust',
  },
  { key: 'workOrExerciseOutdoors', group: 'activity', label: 'work or exercise outdoors' },
  { key: 'twoWheelerOrOpenCommute', group: 'activity', label: 'two-wheeler or open-air commute' },
]);

/**
 * Sustainable alternatives with conservative annual CO2 savings (kg CO2e/year)
 * for typical urban household shifts. All values are hedged estimates.
 */
export const SUSTAINABLE_ALTERNATIVES = Object.freeze({
  carpool_or_metro: {
    id: 'carpool_or_metro',
    label: 'Shift solo petrol/diesel commute to metro, bus, or 3-person carpool',
    baseKgCo2PerKm: 0.14,
    defaultAnnualKg: 420,
    explanation:
      'Replacing ~12 km/day of solo petrol car travel (250 workdays) with shared transit cuts tailpipe PM2.5 precursors and ~350-500 kg CO2/year.',
  },
  clean_cooking_shift: {
    id: 'clean_cooking_shift',
    label: 'Switch from solid biomass (wood/dung/coal) to LPG or induction cooking',
    defaultAnnualKg: 950,
    explanation:
      'Clean cookstoves eliminate most indoor PM2.5 spikes (often 300+ ug/m3 near stoves) and avoid ~800-1,100 kg CO2e/year of incomplete combustion.',
  },
  clean_heating_shift: {
    id: 'clean_heating_shift',
    label: 'Replace charcoal/wood room heating with electric oil-filled radiator & draft sealing',
    defaultAnnualKg: 520,
    explanation:
      'Eliminating indoor/courtyard wood or coal braziers prevents deadly CO + PM2.5 buildup and cuts ~400-650 kg CO2e/winter.',
  },
  no_waste_burning: {
    id: 'no_waste_burning',
    label: 'Compost dry leaves & report open waste/biomass burning via civic helpline',
    defaultAnnualKg: 180,
    explanation:
      'Stopping backyard leaf and trash fires removes concentrated local PM2.5, dioxins, and black carbon while saving ~150-220 kg CO2e/year.',
  },
  work_from_home_2days: {
    id: 'work_from_home_2days',
    label: 'Negotiate 2 remote/hybrid days per week during severe winter smog weeks',
    baseKgCo2PerKm: 0.17,
    defaultAnnualKg: 310,
    explanation:
      'Cutting 40% of peak-hour winter commutes reduces personal rush-hour PM2.5 inhalation and ~250-380 kg CO2/year.',
  },
  green_celebrations: {
    id: 'green_celebrations',
    label: 'Commit to firecracker-free winter festivals and community RWA pledges',
    defaultAnnualKg: 90,
    explanation:
      'Avoiding firecrackers prevents sudden midnight PM2.5 spikes above 500 ug/m3 laden with heavy metals and saves ~70-110 kg CO2e per household.',
  },
});

export const GEMINI_MAX_TOKENS_CHAT = 1536;
export const GEMINI_MAX_TOKENS_PLAN = 8192;

export const PROMPT_LIMITS = Object.freeze({
  MAX_CITY_LENGTH: 80,
  MAX_CHAT_MESSAGE_LENGTH: 500,
  MAX_CHAT_HISTORY_TURNS: 12,
  MAX_CHAT_TURN_LENGTH: 1500,
  MAX_CUSTOM_NOTES_LENGTH: 240,
});
