import { ValidationError } from '../../src/utils/errors.js';
import {
  validateAirQuery,
  validateChatRequest,
  validateImpactRequest,
  validatePlanRequest,
  validateSearchQuery,
} from '../../src/utils/validators.js';

describe('Input validators', () => {
  test('validates city search query and rejects short strings', () => {
    expect(validateSearchQuery('  Delhi  ')).toBe('Delhi');
    expect(() => validateSearchQuery('a')).toThrow(ValidationError);
  });

  test('validates air query by city or coordinates', () => {
    expect(validateAirQuery({ city: 'Patna' })).toEqual({ mode: 'city', city: 'Patna' });
    expect(validateAirQuery({ lat: '28.6', lon: '77.2', name: 'Delhi' })).toEqual({
      mode: 'coords',
      lat: 28.6,
      lon: 77.2,
      name: 'Delhi',
    });
    expect(() => validateAirQuery({})).toThrow(ValidationError);
    expect(() => validateAirQuery({ lat: 95, lon: 77 })).toThrow(ValidationError);
    expect(() => validateAirQuery({ lat: 28 })).toThrow(ValidationError);
  });

  test('validates plan request and fills missing pm25/usAqi via EPA conversion', () => {
    const plan = validatePlanRequest({
      location: { name: 'Delhi', country: 'India', latitude: 28.65, longitude: 77.23 },
      air: { pm25: 125.4 },
      profile: {
        householdSize: 5,
        hasChildren: true,
        hasInfant: true,
        hasPets: true,
        hasWinterHeating: true,
        hasSensitiveBreathing: true,
        hasHeartOrBpSensitivity: true,
        hasAllergyProne: true,
        nearBusyRoad: true,
        nearConstructionOrIndustry: true,
        nearWasteBurning: true,
        kitchenWithoutChimney: true,
        workOrExerciseOutdoors: true,
        twoWheelerOrOpenCommute: true,
        commuteMode: 'car_petrol_diesel',
        cookingFuel: 'lpg',
        homeType: 'apartment',
        budgetLevel: 'low',
      },
      language: 'hi',
      stream: true,
    });

    expect(plan.air.usAqi).toBe(200);
    expect(plan.language).toBe('hi');
    expect(plan.profile.hasChildren).toBe(true);
    expect(plan.profile.hasPets).toBe(true);
    expect(plan.profile.twoWheelerOrOpenCommute).toBe(true);
    expect(plan.stream).toBe(true);
  });

  test('rejects invalid plan, chat, and impact payloads', () => {
    expect(() => validatePlanRequest('not-an-object')).toThrow(ValidationError);
    expect(() =>
      validatePlanRequest({
        location: { name: 'X' },
        air: {},
        language: 'fr',
        profile: { commuteMode: 'jetpack' },
      })
    ).toThrow(ValidationError);

    expect(() => validateChatRequest({ message: '' })).toThrow(ValidationError);
    expect(() => validateChatRequest({ message: 'Hi', history: 'bad' })).toThrow(ValidationError);
    expect(() =>
      validateChatRequest({ message: 'Hi', history: [{ role: 'system', content: 'x' }] })
    ).toThrow(ValidationError);

    expect(() => validateImpactRequest({ pm25: -2, alternatives: ['invalid_alt'] })).toThrow(
      ValidationError
    );
    expect(() => validateImpactRequest({ pm25: 100, alternatives: 'not-array' })).toThrow(
      ValidationError
    );
  });

  test('validates valid chat and impact payloads', () => {
    const chat = validateChatRequest({
      message: 'Which mask works best?',
      history: [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi' },
      ],
      context: { location: { name: 'Lahore' }, air: { usAqi: 220 } },
      language: 'pa',
    });
    expect(chat.context.air.pm25).toBeGreaterThan(100);
    expect(chat.history).toHaveLength(2);

    const impact = validateImpactRequest({
      usAqi: 150,
      alternatives: ['carpool_or_metro', 'carpool_or_metro', 'clean_cooking_shift'],
      commuteKmPerDay: 20,
      householdSize: 4,
    });
    expect(impact.alternatives).toEqual(['carpool_or_metro', 'clean_cooking_shift']);
  });
});
