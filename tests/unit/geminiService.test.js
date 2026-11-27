import { jest } from '@jest/globals';
import { createGeminiService } from '../../src/services/geminiService.js';

const samplePlanInput = {
  location: { name: 'Delhi', country: 'India' },
  air: { pm25: 160, usAqi: 210 },
  profile: {
    householdSize: 4,
    hasChildren: true,
    hasInfant: false,
    hasElderly: false,
    hasPets: false,
    hasWinterHeating: false,
    hasSensitiveBreathing: false,
    hasHeartOrBpSensitivity: false,
    hasAllergyProne: false,
    nearBusyRoad: false,
    nearConstructionOrIndustry: false,
    nearWasteBurning: false,
    kitchenWithoutChimney: false,
    workOrExerciseOutdoors: false,
    twoWheelerOrOpenCommute: false,
    commuteMode: 'public_transit',
    commuteKmPerDay: 10,
    cookingFuel: 'lpg',
    homeType: 'apartment',
    hasPurifier: false,
    budgetLevel: 'low',
    notes: '',
  },
  language: 'en',
};

describe('GeminiService', () => {
  test('initializes real GoogleGenAI client when GEMINI_API_KEY is provided', () => {
    const service = createGeminiService({
      apiKey: 'AIza-dummy-test-key',
      model: 'gemini-2.5-flash',
    });
    expect(service.isConfigured()).toBe(true);
  });

  test('falls back to deterministic rule engine when no API key is configured', async () => {
    const service = createGeminiService({ apiKey: '' });
    expect(service.isConfigured()).toBe(false);

    const plan = await service.generatePlan(samplePlanInput);
    expect(plan.source).toBe('fallback');
    expect(plan.planText).toContain('Impact:');

    const cachedPlan = await service.generatePlan(samplePlanInput);
    expect(cachedPlan.cached).toBe(true);

    const chunks = [];
    service.clearCache();
    const streamed = await service.streamPlan(samplePlanInput, (c) => chunks.push(c));
    expect(streamed.source).toBe('fallback');
    expect(chunks.join('')).toContain('Morning Routine');

    const chat = await service.generateChatReply({
      message: 'Best mask?',
      history: [],
      context: samplePlanInput,
      language: 'en',
    });
    expect(chat.source).toBe('fallback');
  });

  test('uses mocked Gemini client for generatePlan, streamPlan, and chat, and falls back on error', async () => {
    const mockClient = {
      models: {
        generateContent: jest
          .fn()
          .mockResolvedValueOnce({ text: '## 1. Plan\n- Stay indoors\n  Impact: Cuts PM2.5.' })
          .mockResolvedValueOnce({ text: 'Use an N95 mask. Impact: Blocks 95% PM2.5.' }),
        generateContentStream: jest.fn().mockImplementation(async function* () {
          yield { text: '## 1. Streamed\n' };
          yield { text: '- Close windows\n  Impact: Cuts infiltration.' };
        }),
      },
    };

    const service = createGeminiService({ client: mockClient, model: 'gemini-2.5-flash' });
    expect(service.isConfigured()).toBe(true);

    const plan = await service.generatePlan(samplePlanInput);
    expect(plan.source).toBe('gemini');
    expect(plan.planText).toContain('Stay indoors');

    service.clearCache();
    const chunks = [];
    const streamed = await service.streamPlan(samplePlanInput, (c) => chunks.push(c));
    expect(streamed.source).toBe('gemini');
    expect(chunks).toHaveLength(2);

    const chat = await service.generateChatReply({
      message: 'Which mask?',
      history: [{ role: 'user', content: 'Hi' }],
      context: samplePlanInput,
      language: 'en',
    });
    expect(chat.source).toBe('gemini');
    expect(chat.reply).toContain('N95');

    // Now simulate upstream Gemini failure -> seamless fallback
    mockClient.models.generateContent.mockRejectedValue(new Error('Quota exceeded'));
    mockClient.models.generateContentStream.mockRejectedValue(new Error('Stream error'));
    service.clearCache();

    const failedPlan = await service.generatePlan(samplePlanInput);
    expect(failedPlan.source).toBe('fallback');

    const fallbackChunks = [];
    const failedStream = await service.streamPlan(samplePlanInput, (c) => fallbackChunks.push(c));
    expect(failedStream.source).toBe('fallback');
    expect(fallbackChunks.join('')).toContain('Morning Routine');

    const failedChat = await service.generateChatReply({
      message: 'Help?',
      history: [],
      context: samplePlanInput,
      language: 'en',
    });
    expect(failedChat.source).toBe('fallback');

    // Empty response fallback + prompt coverage across all vulnerability flags
    mockClient.models.generateContent.mockResolvedValue({ text: '   ' });
    mockClient.models.generateContentStream.mockImplementation(async function* () {
      yield { text: '' };
    });
    service.clearCache();

    const richInput = {
      ...samplePlanInput,
      air: { pm25: 200, usAqi: 250, pm10: 320 },
      profile: {
        ...samplePlanInput.profile,
        hasChildren: true,
        hasInfant: true,
        hasElderly: true,
        hasSensitiveBreathing: true,
        hasHeartOrBpSensitivity: true,
        workOrExerciseOutdoors: true,
        hasPurifier: true,
      },
      language: 'hi',
    };
    const emptyPlan = await service.generatePlan(richInput);
    expect(emptyPlan.source).toBe('fallback');
    const emptyStream = await service.streamPlan(richInput, () => {});
    expect(emptyStream.source).toBe('fallback');
  });
});
