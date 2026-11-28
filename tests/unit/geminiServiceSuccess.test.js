// Tests for successful GeminiService paths to improve branch coverage
import { jest } from '@jest/globals';
import { createGeminiService } from '../../src/services/geminiService.js';

// Simple async generator to mock streaming response
async function* mockStreamGenerator() {
  yield { text: 'Part1 ' };
  yield { text: 'Part2' };
}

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

const dummyChatInput = {
  message: 'Test message',
  history: [],
  context: {
    location: { name: 'TestCity' },
    air: { usAqi: 100, pm25: 12 },
    profile: {},
  },
  language: 'en',
};

describe('GeminiService success paths', () => {
  test('generatePlan returns cleaned Gemini text and caches result', async () => {
    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({ text: '**Bold** `code`' }),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const result1 = await service.generatePlan(dummyPlanInput);
    expect(result1.source).toBe('gemini');
    expect(result1.planText).toBe('Bold code'); // markdown stripped
    const result2 = await service.generatePlan(dummyPlanInput);
    expect(result2.cached).toBe(true);
  });

  test('streamPlan streams chunks, returns result and caches', async () => {
    const mockClient = {
      models: {
        generateContentStream: jest.fn().mockResolvedValue(mockStreamGenerator()),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const chunks = [];
    const result1 = await service.streamPlan(dummyPlanInput, (c) => chunks.push(c));
    expect(chunks.join('')).toBe('Part1 Part2');
    expect(result1.source).toBe('gemini');
    // second call should hit cache
    const chunks2 = [];
    const result2 = await service.streamPlan(dummyPlanInput, (c) => chunks2.push(c));
    expect(result2.cached).toBe(true);
    expect(chunks2).toContain(result2.planText);
  });

  test('generateChatReply returns cleaned text', async () => {
    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({ text: '**Bold** `code`' }),
      },
    };
    const service = createGeminiService({ apiKey: 'fake', client: mockClient });
    const reply = await service.generateChatReply(dummyChatInput);
    expect(reply.source).toBe('gemini');
    expect(reply.reply).toBe('Bold code');
  });
});
