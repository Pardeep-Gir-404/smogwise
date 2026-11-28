// Extra GeminiService tests that cover the remaining branches
import { jest } from '@jest/globals';
import { createGeminiService } from '../../src/services/geminiService.js';
import { generateRuleBasedPlan } from '../../src/services/ruleEngineService.js';

const planInput = {
  location: { name: 'ExtraCity' },
  air: { usAqi: 120, pm25: 40 },
  profile: {
    commuteMode: 'public_transit',
    commuteKmPerDay: 8,
    cookingFuel: 'lpg',
  },
  language: 'en',
};

async function* streamWithoutText() {
  yield {};
  yield { text: '' };
}

describe('GeminiService extra branches', () => {
  test('streamPlan uses the rule engine directly when unconfigured and nothing is cached', async () => {
    const service = createGeminiService({ apiKey: '' });
    const chunks = [];
    const result = await service.streamPlan(planInput, (c) => chunks.push(c));
    const fallback = generateRuleBasedPlan(planInput);

    expect(service.isConfigured()).toBe(false);
    expect(result.source).toBe('fallback');
    expect(result.cached).toBe(false);
    expect(chunks).toEqual([fallback.planText]);
  });

  test('streamPlan falls back when Gemini returns an empty stream', async () => {
    const mockClient = {
      models: {
        generateContentStream: jest.fn().mockResolvedValue(streamWithoutText()),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const chunks = [];
    const result = await service.streamPlan(planInput, (c) => chunks.push(c));

    expect(result.source).toBe('fallback');
    expect(chunks).toHaveLength(1);
  });

  test('clearCache empties the plan cache so the next call is not cached', async () => {
    const service = createGeminiService({ apiKey: '' });
    await service.generatePlan(planInput);
    const cachedResult = await service.generatePlan(planInput);
    expect(cachedResult.cached).toBe(true);

    service.clearCache();
    const afterClear = await service.generatePlan(planInput);
    expect(afterClear.cached).toBe(false);
  });

  test('createGeminiService works with only default options', () => {
    const service = createGeminiService({});
    expect(service.isConfigured()).toBe(false);
  });

  test('a provided client makes the service configured without an API key', () => {
    const service = createGeminiService({ client: { models: {} } });
    expect(service.isConfigured()).toBe(true);
  });
});
