import {
  generateRuleBasedChatReply,
  generateRuleBasedPlan,
} from '../../src/services/ruleEngineService.js';

const location = { name: 'Patna' };
const air = { usAqi: 237, pm25: 180.2 };

const reply = (message, language = 'en', airOverride = air) =>
  generateRuleBasedChatReply({
    message,
    context: { location, air: airOverride, profile: {} },
    language,
  }).reply;

describe('rule-based chat replies', () => {
  test('greeting and help questions get the capabilities list', () => {
    expect(reply('Hello')).toContain('daily routine');
    expect(reply('What i can do telll me')).toContain('daily routine');
  });

  test('school question at high AQI gets a school-specific answer with Impact', () => {
    const text = reply('Is it safe for my child to go to school?');
    expect(text).toContain('children');
    expect(text).toContain('Impact:');
  });

  test('school question at moderate AQI gets the relaxed answer', () => {
    const text = reply('school today?', 'en', { usAqi: 90, pm25: 30 });
    expect(text).toContain('generally fine');
  });

  test('sleep question gets a bedroom answer', () => {
    expect(reply('how to sleep better tonight')).toContain('sealed');
  });

  test('replies mention offline mode', () => {
    expect(reply('hello')).toContain('Offline guidance mode');
  });

  test('different questions give different answers', () => {
    expect(reply('hello')).not.toEqual(reply('is it safe for school'));
  });

  test('hindi and punjabi replies are localised', () => {
    expect(reply('hello', 'hi')).toContain('ऑफ़लाइन');
    expect(reply('hello', 'pa')).toContain('ਆਫ਼ਲਾਈਨ');
  });
});

describe('plan wording', () => {
  const plan = (profile) =>
    generateRuleBasedPlan({ location, air, profile, language: 'en' }).planText;

  test('selected groups are joined as natural language', () => {
    const text = plan({ hasChildren: true, hasPets: true, hasHeartOrBpSensitivity: true });
    expect(text).toMatch(/extra care for .+, .+ and .+/i);
  });

  test('two groups are joined with "and" only', () => {
    expect(plan({ hasChildren: true, hasPets: true })).toMatch(
      /extra care for [^,]+ and [^,.]+\./i
    );
  });

  test('no extra-care clause when nothing is selected', () => {
    expect(plan({})).not.toContain('extra care for');
  });

  test('LPG is capitalised', () => {
    const text = plan({ cookingFuel: 'lpg' });
    expect(text).toContain('LPG');
    expect(text).not.toContain('clean lpg');
  });

  test('non-solo commute uses the improved wording', () => {
    expect(plan({ commuteMode: 'public_transit' })).toContain('Keep commuting by public transit');
  });
});
