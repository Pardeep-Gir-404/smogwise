import {
  generateRuleBasedChatReply,
  generateRuleBasedPlan,
} from '../../src/services/ruleEngineService.js';

describe('Deterministic ruleEngineService', () => {
  const baseInput = {
    location: { name: 'Delhi', country: 'India' },
    air: { pm25: 190, usAqi: 245, pm10: 290 },
    profile: {
      householdSize: 5,
      hasChildren: true,
      hasElderly: true,
      hasRespiratoryOrHeartCondition: true,
      hasPregnancy: false,
      hasOutdoorWorkers: true,
      commuteMode: 'car_petrol_diesel',
      commuteKmPerDay: 18,
      cookingFuel: 'biomass_wood_cowdung',
      homeType: 'semi_open_home',
      hasPurifier: false,
      budgetLevel: 'low',
      notes: '',
    },
  };

  test('includes every required section, explicit Impact lines, winter causes, community actions, and medical disclaimer', () => {
    const result = generateRuleBasedPlan({ ...baseInput, language: 'en' });

    expect(result.source).toBe('fallback');
    expect(result.planText).toContain('Morning Routine');
    expect(result.planText).toContain('Indoor Air Hacks (Low-Cost First)');
    expect(result.planText).toContain('Greener Alternatives');
    expect(result.planText).toContain('Community Actions');
    expect(result.planText).toContain('Your Impact');
    expect(result.planText).toContain('Medical Disclaimer');
    expect(result.planText).toContain('temperature inversion');
    expect(result.planText).toContain('crop-residue');
    expect(result.planText).toContain('firecrackers');
    expect(result.planText).toContain('carpool');

    // Every bullet point should be accompanied by an Impact: line
    const impactMatches = result.planText.match(/Impact:/g) || [];
    expect(impactMatches.length).toBeGreaterThanOrEqual(11);
  });

  test('supports hi and pa languages and purifier/high-budget variations', () => {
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

    const paPlan = generateRuleBasedPlan({
      ...baseInput,
      language: 'pa',
      air: { pm25: 40, usAqi: 112 },
      profile: {
        ...baseInput.profile,
        hasChildren: false,
        hasElderly: false,
        hasRespiratoryOrHeartCondition: false,
        hasPregnancy: false,
        hasOutdoorWorkers: false,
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

  test('generates targeted rule-based chat replies across topics', () => {
    const maskReply = generateRuleBasedChatReply({
      message: 'Should kids wear N95 masks to school?',
      context: baseInput,
      language: 'en',
    });
    expect(maskReply.reply).toContain('N95/FFP2');
    expect(maskReply.reply).toContain('Impact:');

    const purifierReply = generateRuleBasedChatReply({
      message: 'How do I run a purifier and seal windows?',
      context: baseInput,
      language: 'hi',
    });
    expect(purifierReply.reply).toContain('प्रभाव (Impact):');

    const cookingReply = generateRuleBasedChatReply({
      message: 'Is wood heating or stubble burning harmful?',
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
