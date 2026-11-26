import {
  BUDGET_LEVELS,
  COMMUTE_MODES,
  COOKING_FUELS,
  DEFAULT_LANGUAGE,
  HEALTH_METRICS,
  HOME_TYPES,
  PROMPT_LIMITS,
  SUPPORTED_LANGUAGES,
  SUSTAINABLE_ALTERNATIVES,
} from '../config/constants.js';
import { pm25ToUsAqi, usAqiToPm25 } from './aqi.js';
import { ValidationError } from './errors.js';
import { sanitisePromptText } from './promptGuard.js';

function assertObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError(`${label} must be a JSON object.`, [`${label} is invalid.`]);
  }
}

function parseOptionalNumber(val, min, max, fieldName, errors) {
  if (val === undefined || val === null || val === '') {
    return undefined;
  }
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) {
    errors.push(`${fieldName} must be a number between ${min} and ${max}.`);
    return undefined;
  }
  return num;
}

function parseEnum(val, allowed, fallback, fieldName, errors) {
  if (val === undefined || val === null || val === '') {
    return fallback;
  }
  if (typeof val !== 'string' || !allowed.includes(val)) {
    errors.push(`${fieldName} must be one of: ${allowed.join(', ')}.`);
    return fallback;
  }
  return val;
}

function parseBoolean(val, fallback = false) {
  return typeof val === 'boolean' ? val : fallback;
}

function validateChatHistory(rawHistory, errors) {
  if (!Array.isArray(rawHistory)) {
    errors.push('history must be an array.');
    return [];
  }
  const history = [];
  for (const turn of rawHistory.slice(-PROMPT_LIMITS.MAX_CHAT_HISTORY_TURNS)) {
    const validRole = turn?.role === 'user' || turn?.role === 'assistant';
    if (!turn || typeof turn !== 'object' || !validRole || typeof turn.content !== 'string') {
      errors.push('Each history entry must have role ("user"|"assistant") and string content.');
      break;
    }
    const cleanTurn = sanitisePromptText(turn.content, PROMPT_LIMITS.MAX_CHAT_TURN_LENGTH);
    if (cleanTurn) {
      history.push({ role: turn.role, content: cleanTurn });
    }
  }
  return history;
}

/**
 * Validates and normalises language code.
 *
 * @param {string} [language] Requested language code.
 * @param {Array<string>} [errors] Optional error collector.
 * @returns {string} Supported language code ('en' | 'hi' | 'pa').
 */
export function validateLanguage(language, errors = []) {
  return parseEnum(language, SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE, 'language', errors);
}

/**
 * Validates city search query parameter.
 *
 * @param {string} query Raw query string.
 * @returns {string} Sanitised search term.
 */
export function validateSearchQuery(query) {
  const clean = sanitisePromptText(query, PROMPT_LIMITS.MAX_CITY_LENGTH);
  if (clean.length < 2) {
    throw new ValidationError('Search query must be at least 2 characters.', [
      'Query parameter "q" must be between 2 and 80 characters.',
    ]);
  }
  return clean;
}

/**
 * Validates `/api/air` query parameters (either `city` or `lat` + `lon`).
 *
 * @param {object} query Express `req.query`.
 * @returns {object} Parsed query mode and parameters.
 */
export function validateAirQuery(query) {
  const errors = [];
  if (query.lat !== undefined || query.lon !== undefined) {
    const lat = parseOptionalNumber(query.lat, -90, 90, 'lat', errors);
    const lon = parseOptionalNumber(query.lon, -180, 180, 'lon', errors);
    if (lat === undefined || lon === undefined) {
      errors.push('Both lat and lon are required when querying by coordinates.');
    }
    if (errors.length > 0) {
      throw new ValidationError('Invalid air quality query parameters.', errors);
    }
    const name = sanitisePromptText(query.name || '', PROMPT_LIMITS.MAX_CITY_LENGTH);
    return { mode: 'coords', lat, lon, name: name || undefined };
  }

  const city = sanitisePromptText(query.city || '', PROMPT_LIMITS.MAX_CITY_LENGTH);
  if (city.length < 2) {
    throw new ValidationError('Provide a city name (at least 2 characters) or lat/lon.', [
      'Query parameter "city" (min 2 chars) or "lat"+"lon" is required.',
    ]);
  }
  return { mode: 'city', city };
}

/**
 * Validates and normalises a location object.
 *
 * @param {object} location Raw location input.
 * @param {Array<string>} errors Error collector.
 * @returns {object} Normalised location.
 */
export function validateLocation(location, errors) {
  if (!location || typeof location !== 'object' || Array.isArray(location)) {
    errors.push('location object is required.');
    return { name: 'Your Area' };
  }
  const name = sanitisePromptText(location.name || '', PROMPT_LIMITS.MAX_CITY_LENGTH);
  if (name.length < 2) {
    errors.push('location.name must be at least 2 characters.');
  }
  const country = sanitisePromptText(location.country || '', 60);
  const latitude = parseOptionalNumber(location.latitude, -90, 90, 'location.latitude', errors);
  const longitude = parseOptionalNumber(
    location.longitude,
    -180,
    180,
    'location.longitude',
    errors
  );

  return {
    name: name || 'Your Area',
    ...(country ? { country } : {}),
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
  };
}

/**
 * Validates air quality metrics, filling missing PM2.5 or US AQI via EPA conversion.
 *
 * @param {object} air Raw air input.
 * @param {Array<string>} errors Error collector.
 * @returns {{ pm25: number, usAqi: number, pm10?: number }}
 */
export function validateAirMetrics(air, errors) {
  if (!air || typeof air !== 'object' || Array.isArray(air)) {
    errors.push('air object with pm25 or usAqi is required.');
    return { pm25: 0, usAqi: 0 };
  }
  const pm25Raw = parseOptionalNumber(
    air.pm25,
    0,
    HEALTH_METRICS.MAX_PM25_UG_M3,
    'air.pm25',
    errors
  );
  const usAqiRaw = parseOptionalNumber(
    air.usAqi,
    0,
    HEALTH_METRICS.MAX_US_AQI,
    'air.usAqi',
    errors
  );
  const pm10 = parseOptionalNumber(air.pm10, 0, HEALTH_METRICS.MAX_PM10_UG_M3, 'air.pm10', errors);

  if (pm25Raw === undefined && usAqiRaw === undefined) {
    errors.push('Provide at least one of air.pm25 or air.usAqi.');
    return { pm25: 0, usAqi: 0 };
  }

  const pm25 = pm25Raw !== undefined ? pm25Raw : usAqiToPm25(usAqiRaw);
  const usAqi = usAqiRaw !== undefined ? Math.round(usAqiRaw) : pm25ToUsAqi(pm25);
  return { pm25, usAqi, ...(pm10 !== undefined ? { pm10 } : {}) };
}

/**
 * Validates and normalises a household profile object.
 *
 * @param {object} [profile={}] Raw household profile.
 * @param {Array<string>} [errors=[]] Error collector.
 * @returns {object} Normalised household profile.
 */
export function validateHouseholdProfile(profile = {}, errors = []) {
  if (typeof profile !== 'object' || Array.isArray(profile) || profile === null) {
    errors.push('profile must be an object.');
    return {};
  }
  const householdSize =
    parseOptionalNumber(profile.householdSize, 1, 20, 'profile.householdSize', errors) ?? 4;
  const commuteKmPerDay =
    parseOptionalNumber(profile.commuteKmPerDay, 0, 200, 'profile.commuteKmPerDay', errors) ?? 12;

  return {
    householdSize: Math.round(householdSize),
    hasChildren: parseBoolean(profile.hasChildren),
    hasElderly: parseBoolean(profile.hasElderly),
    hasRespiratoryOrHeartCondition: parseBoolean(profile.hasRespiratoryOrHeartCondition),
    hasPregnancy: parseBoolean(profile.hasPregnancy),
    hasOutdoorWorkers: parseBoolean(profile.hasOutdoorWorkers),
    commuteMode: parseEnum(
      profile.commuteMode,
      COMMUTE_MODES,
      'public_transit',
      'profile.commuteMode',
      errors
    ),
    commuteKmPerDay,
    cookingFuel: parseEnum(
      profile.cookingFuel,
      COOKING_FUELS,
      'lpg',
      'profile.cookingFuel',
      errors
    ),
    homeType: parseEnum(profile.homeType, HOME_TYPES, 'apartment', 'profile.homeType', errors),
    hasPurifier: parseBoolean(profile.hasPurifier),
    budgetLevel: parseEnum(
      profile.budgetLevel,
      BUDGET_LEVELS,
      'low',
      'profile.budgetLevel',
      errors
    ),
    notes: sanitisePromptText(profile.notes || '', PROMPT_LIMITS.MAX_CUSTOM_NOTES_LENGTH),
  };
}

/**
 * Validates `/api/plan` request payload.
 *
 * @param {object} body Request body.
 * @returns {object} Validated plan input.
 */
export function validatePlanRequest(body) {
  assertObject(body, 'Request body');
  const errors = [];
  const location = validateLocation(body.location, errors);
  const air = validateAirMetrics(body.air, errors);
  const profile = validateHouseholdProfile(body.profile || {}, errors);
  const language = validateLanguage(body.language, errors);
  const stream = parseBoolean(body.stream);

  if (errors.length > 0) {
    throw new ValidationError('Invalid plan request payload.', errors);
  }
  return { location, air, profile, language, stream };
}

/**
 * Validates `/api/chat` request payload.
 *
 * @param {object} body Request body.
 * @returns {object} Validated chat input.
 */
export function validateChatRequest(body) {
  assertObject(body, 'Request body');
  const errors = [];
  const message = sanitisePromptText(body.message || '', PROMPT_LIMITS.MAX_CHAT_MESSAGE_LENGTH);
  if (message.length < 1) {
    errors.push('message is required (1 to 500 characters).');
  }
  const history = validateChatHistory(body.history === undefined ? [] : body.history, errors);
  const ctx = body.context && typeof body.context === 'object' ? body.context : {};
  const location = ctx.location ? validateLocation(ctx.location, errors) : { name: 'Your Area' };
  const air = ctx.air ? validateAirMetrics(ctx.air, errors) : { pm25: 120, usAqi: 184 };
  const profile = validateHouseholdProfile(ctx.profile || {}, errors);
  const language = validateLanguage(body.language, errors);

  if (errors.length > 0) {
    throw new ValidationError('Invalid chat request payload.', errors);
  }
  return {
    message,
    history,
    context: { location, air, profile },
    language,
    stream: parseBoolean(body.stream),
  };
}

/**
 * Validates `/api/impact` request payload.
 *
 * @param {object} body Request body.
 * @returns {object} Validated impact calculation input.
 */
export function validateImpactRequest(body) {
  assertObject(body, 'Request body');
  const errors = [];
  const air = validateAirMetrics({ pm25: body.pm25, usAqi: body.usAqi }, errors);
  const commuteKmPerDay =
    parseOptionalNumber(body.commuteKmPerDay, 0, 200, 'commuteKmPerDay', errors) ?? 12;
  const householdSize =
    parseOptionalNumber(body.householdSize, 1, 20, 'householdSize', errors) ?? 4;

  const rawAlts = body.alternatives === undefined ? [] : body.alternatives;
  const validKeys = new Set(Object.keys(SUSTAINABLE_ALTERNATIVES));
  const alternatives = [];
  if (!Array.isArray(rawAlts)) {
    errors.push('alternatives must be an array of option IDs.');
  } else {
    for (const item of rawAlts) {
      if (typeof item !== 'string' || !validKeys.has(item)) {
        errors.push(`Unknown sustainable alternative: ${String(item)}`);
      } else if (!alternatives.includes(item)) {
        alternatives.push(item);
      }
    }
  }
  if (errors.length > 0) {
    throw new ValidationError('Invalid impact calculation payload.', errors);
  }
  return {
    pm25: air.pm25,
    usAqi: air.usAqi,
    alternatives,
    commuteKmPerDay,
    householdSize: Math.round(householdSize),
  };
}
