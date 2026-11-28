import { jest } from '@jest/globals';
import { createGeminiService } from '../../src/services/geminiService.js';

const planInput = {
  location: { name: 'Delhi' },
  air: { usAqi: 197, pm25: 145 },
  profile: {
    commuteMode: 'public_transit',
    cookingFuel: 'lpg',
    homeType: 'apartment',
    budgetLevel: 'low',
  },
  language: 'en',
};

function clientWithFinishReason(finishReason) {
  return {
    models: {
      generateContentStream: jest.fn().mockImplementation(async () =>
        (async function* stream() {
          yield { text: 'Part one. ', candidates: [{ finishReason }] };
        })()
      ),
    },
  };
}

describe('streamPlan truncation handling', () => {
  test('does not cache a plan that hit the token limit', async () => {
    const service = createGeminiService({ client: clientWithFinishReason('MAX_TOKENS') });
    const first = await service.streamPlan(planInput, () => {});
    const second = await service.streamPlan(planInput, () => {});
    expect(first.source).toBe('gemini');
    expect(second.cached).toBe(false);
  });

  test('caches a plan that finished normally', async () => {
    const service = createGeminiService({ client: clientWithFinishReason('STOP') });
    await service.streamPlan(planInput, () => {});
    const again = await service.streamPlan(planInput, () => {});
    expect(again.cached).toBe(true);
  });
});
