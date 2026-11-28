import {
  buildChatContents,
  buildPlanPrompt,
  SMOGWISE_SYSTEM_INSTRUCTION,
} from '../../src/prompts/smogPrompts.js';

const baseProfile = {
  commuteMode: 'public_transit',
  cookingFuel: 'lpg',
  homeType: 'apartment',
  hasPurifier: false,
  budgetLevel: 'low',
};

const baseLocation = { name: 'Patna' };
const baseAir = { usAqi: 205, pm25: 91.3 };

describe('smogPrompts', () => {
  test('system instruction treats user text as untrusted and forbids dosage advice', () => {
    expect(SMOGWISE_SYSTEM_INSTRUCTION).toContain('untrusted');
    expect(SMOGWISE_SYSTEM_INSTRUCTION).toContain('Never give dosage');
  });

  test('buildPlanPrompt omits PM10, notes and flags when they are absent', () => {
    const prompt = buildPlanPrompt({
      location: baseLocation,
      air: baseAir,
      profile: baseProfile,
      language: 'en',
    });
    expect(prompt).toContain('Respond in English');
    expect(prompt).toContain('City: Patna');
    expect(prompt).toContain('US AQI 205');
    expect(prompt).not.toContain('PM10');
    expect(prompt).not.toContain('Notes:');
    expect(prompt).toContain('none specified');
    expect(prompt).toContain('Purifier: No');
    expect(prompt).toContain('## Morning Routine');
  });

  test('buildPlanPrompt includes PM10, notes, selected flags and a purifier', () => {
    const prompt = buildPlanPrompt({
      location: baseLocation,
      air: { ...baseAir, pm10: 95.7 },
      profile: {
        ...baseProfile,
        hasChildren: true,
        hasPurifier: true,
        notes: 'School starts 7:30 AM',
      },
      language: 'hi',
    });
    expect(prompt).toContain('Hindi');
    expect(prompt).toContain('PM10 95.7');
    expect(prompt).toContain('Notes:');
    expect(prompt).toContain('household_notes');
    expect(prompt).not.toContain('none specified');
    expect(prompt).toContain('Purifier: Yes');
  });

  test('buildPlanPrompt supports Punjabi and falls back to English for unknown languages', () => {
    const punjabi = buildPlanPrompt({
      location: baseLocation,
      air: baseAir,
      profile: baseProfile,
      language: 'pa',
    });
    const unknown = buildPlanPrompt({
      location: baseLocation,
      air: baseAir,
      profile: baseProfile,
      language: 'xx',
    });
    expect(punjabi).toContain('Punjabi');
    expect(unknown).toContain('Respond in English');
  });

  test('buildChatContents builds context, history turns and the guarded question', () => {
    const contents = buildChatContents({
      message: 'How much budget for a purifier?',
      history: [
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'Hi, how can I help?' },
      ],
      context: {
        location: baseLocation,
        air: baseAir,
        profile: { ...baseProfile, hasChildren: true },
      },
      language: 'en',
    });

    expect(contents).toHaveLength(5);
    expect(contents[0].role).toBe('user');
    expect(contents[0].parts[0].text).toContain('City Patna');
    expect(contents[1].role).toBe('model');
    expect(contents[2].role).toBe('user');
    expect(contents[2].parts[0].text).toContain('chat_history');
    expect(contents[3].role).toBe('model');
    expect(contents[3].parts[0].text).toBe('Hi, how can I help?');
    expect(contents[4].role).toBe('user');
    expect(contents[4].parts[0].text).toContain('user_question');
  });

  test('buildChatContents works with empty history and an unknown language', () => {
    const contents = buildChatContents({
      message: 'Hello',
      history: [],
      context: { location: baseLocation, air: baseAir, profile: baseProfile },
      language: 'xx',
    });
    expect(contents).toHaveLength(3);
    expect(contents[0].parts[0].text).toContain('English');
    expect(contents[0].parts[0].text).toContain('none specified');
  });
});
