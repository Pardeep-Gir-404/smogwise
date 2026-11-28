// Tests for GeminiService when not configured (no API key)
import { createGeminiService } from '../../src/services/geminiService.js';
import {
  generateRuleBasedPlan,
  generateRuleBasedChatReply,
} from '../../src/services/ruleEngineService.js';

const dummyPlanInput = {
  location: { name: 'TestCity' },
  air: { usAqi: 100, pm25: 12 },
  profile: {},
  language: 'en',
};

const dummyChatInput = {
  message: 'Hello',
  context: {
    location: { name: 'TestCity' },
    air: { usAqi: 100, pm25: 12 },
    profile: {},
  },
  language: 'en',
};

describe('GeminiService unconfigured (no API key)', () => {
  const service = createGeminiService({ apiKey: '' }); // no client, not configured

  test('generatePlan falls back to rule-based plan', async () => {
    const result = await service.generatePlan(dummyPlanInput);
    const fallback = generateRuleBasedPlan(dummyPlanInput);
    expect(result.source).toBe('fallback');
    expect(result.planText).toBe(fallback.planText);
  });

  test('streamPlan falls back and streams fallback text', async () => {
    const chunks = [];
    const result = await service.streamPlan(dummyPlanInput, (c) => chunks.push(c));
    const fallback = generateRuleBasedPlan(dummyPlanInput);
    expect(result.source).toBe('fallback');
    expect(result.planText).toBe(fallback.planText);
    expect(chunks).toContain(fallback.planText);
  });

  test('generateChatReply falls back to rule-based chat reply', async () => {
    const result = await service.generateChatReply(dummyChatInput);
    const fallback = generateRuleBasedChatReply(dummyChatInput);
    expect(result).toEqual(fallback);
  });
});
