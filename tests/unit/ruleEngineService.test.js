import {
  generateRuleBasedChatReply,
  generateRuleBasedPlan,
} from '../../src/services/ruleEngineService.js';

describe('Deterministic ruleEngineService', () => {
  const allFlagsTrue = {
    hasChildren: true,
    hasInfant: true,
    hasElderly: true,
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
  };

  const baseInput = {
    location: { name: 'Delhi', country: 'India' },
    air: { pm25: 190, usAqi: 245, pm10: 290 },
    profile: {
      householdSize: 5,
      ...allFlagsTrue,
      commuteMode: 'car_petrol_diesel',
      commuteKmPerDay: 18,
      cookingFuel: 'biomass_wood_cowdung',
      homeType: 'semi_open_home',
      hasPurifier: false,
      budgetLevel: 'low',
      notes: '',
    },
  };

  test('covers all 14 options, explicit Impact lines, winter causes, community actions, and wellness disclaimer', () => {
    const result = generateRuleBasedPlan({ ...baseInput, language: 'en' });

    expect(result.source).toBe('fallback');
    expect(result.planText).toContain('Morning Routine');
    expect(result.planText).toContain('Indoor Air Hacks (Low-Cost First)');
    expect(result.planText).toContain('Greener Alternatives');
    expect(result.planText).toContain('Community Actions');
    expect(result.planText).toContain('Your Impact');
    expect(result.planText).toContain('Medical Disclaimer');
    expect(result.planText).toContain('Children at Home');
    expect(result.planText).toContain('Infant or Newborn Protection');
    expect(result.planText).toContain('Older Adults (60+)');
    expect(result.planText).toContain('Pets at Home');
    expect(result.planText).toContain('Winter Heating Safety');
    expect(result.planText).toContain('Sensitive Breathing Care');
    expect(result.planText).toContain('Heart & Blood Pressure Care');
    expect(result.planText).toContain('Allergy-Prone Comfort');
    expect(result.planText).toContain('Near a Busy Road');
    expect(result.planText).toContain('Near Construction or Industry');
    expect(result.planText).toContain('Waste or Garbage Burning Nearby');
    expect(result.planText).toContain('Kitchen Without Chimney or Exhaust');
    expect(result.planText).toContain('Outdoor Work or Exercise');
    expect(result.planText).toContain('Two-Wheeler or Open-Air Commute');
    expect(result.planText).not.toMatch(/asthma|pregnancy|copd|diabetes|smoker/i);

    const impactMatches = result.planText.match(/Impact:/g) || [];
    expect(impactMatches.length).toBeGreaterThanOrEqual(22);
  });

  test('supports hi and pa languages and purifier/high-budget/no-flags variations', () => {
    const hiPlan = generateRuleBasedPlan({
      ...baseInput,
      language: 'hi',
      profile: {
        ...baseInput.profile,
        hasPurifier: true,
        budgetLevel: 'high',
        commuteMode: 'public_transit',
        cookingFuel: 'lpg',
      },
    });
    expect(hiPlan.language).toBe('hi');
    expect(hiPlan.planText).toContain('प्रभाव (Impact):');
    expect(hiPlan.planText).toContain('Clean-Room Mode');

    const noFlags = Object.fromEntries(Object.keys(allFlagsTrue).map((k) => [k, false]));
    const paPlan = generateRuleBasedPlan({
      ...baseInput,
      language: 'pa',
      air: { pm25: 40, usAqi: 112 },
      profile: {
        ...baseInput.profile,
        ...noFlags,
        commuteMode: 'two_wheeler',
        budgetLevel: 'medium',
        hasPurifier: false,
      },
    });
    expect(paPlan.language).toBe('pa');
    expect(paPlan.planText).toContain('ਪ੍ਰਭਾਵ (Impact):');
    expect(paPlan.planText).toContain('Corsi-Rosenthal');

    const unknownLangPlan = generateRuleBasedPlan({
      ...baseInput,
      language: 'fr',
      air: { pm25: 30, usAqi: 88 },
    });
    expect(unknownLangPlan.language).toBe('en');
  });

  test('generates targeted rule-based chat replies across topics without dosage advice', () => {
    const maskReply = generateRuleBasedChatReply({
      message: 'Should two-wheeler riders wear N95 masks?',
      context: baseInput,
      language: 'en',
    });
    expect(maskReply.reply).toContain('N95/FFP2');
    expect(maskReply.reply).toContain('Impact:');

    const purifierReply = generateRuleBasedChatReply({
      message: 'How do I clean pet paws and seal busy road windows?',
      context: baseInput,
      language: 'hi',
    });
    expect(purifierReply.reply).toContain('प्रभाव (Impact):');

    const cookingReply = generateRuleBasedChatReply({
      message: 'Garbage burning and wood heating nearby',
      context: baseInput,
      language: 'pa',
    });
    expect(cookingReply.reply).toContain('ਪ੍ਰਭਾਵ (Impact):');

    const genericReply = generateRuleBasedChatReply({
      message: 'Any general advice?',
      context: baseInput,
      language: 'en',
    });
    expect(genericReply.reply).toContain('Medical disclaimer');
  });
});
