// Tests for error handling paths in geminiService
import { createGeminiService } from '../../src/services/geminiService.js';
import { jest } from '@jest/globals';
import {
  generateRuleBasedPlan,
  generateRuleBasedChatReply,
} from '../../src/services/ruleEngineService.js';

// Mock plan input with required fields for fallback handling
const dummyPlanInput = {
  location: { name: 'TestCity' },
  air: { usAqi: 100, pm25: 12 },
  profile: {
    commuteMode: 'car_petrol_diesel',
    commuteKmPerDay: 10,
    cookingFuel: 'electric',
  },
  language: 'en',
};

// Mock chat input for fallback handling
const dummyChatInput = {
  message: 'Test message',
  context: {
    location: { name: 'TestCity' },
    air: { usAqi: 100, pm25: 12 },
    profile: {},
  },
  language: 'en',
};

describe('GeminiService error fallback paths', () => {
  test('generatePlan falls back on empty Gemini response', async () => {
    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({ text: '' }),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const result = await service.generatePlan(dummyPlanInput);
    const fallback = generateRuleBasedPlan(dummyPlanInput);
    expect(result).toEqual(fallback);
  });

  test('streamPlan falls back when Gemini stream throws', async () => {
    const mockClient = {
      models: {
        generateContentStream: jest.fn().mockImplementation(() => {
          throw new Error('stream error');
        }),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const chunks = [];
    const result = await service.streamPlan(dummyPlanInput, (c) => chunks.push(c));
    const fallback = generateRuleBasedPlan(dummyPlanInput);
    expect(result).toEqual(fallback);
    expect(chunks).toContain(fallback.planText);
  });

  test('generateChatReply falls back on Gemini call failure', async () => {
    const mockClient = {
      models: {
        generateContent: jest.fn().mockImplementation(() => {
          throw new Error('chat error');
        }),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const result = await service.generateChatReply(dummyChatInput);
    const fallback = generateRuleBasedChatReply(dummyChatInput);
    expect(result).toEqual(fallback);
  });
});
