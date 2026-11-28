import { jest } from '@jest/globals';
import { createPlanController } from '../../src/controllers/planController.js';

function mockResponse() {
  return {
    headersSent: false,
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    write: jest.fn(),
    end: jest.fn(),
    json: jest.fn(),
    flushHeaders: jest.fn(),
  };
}

describe('planController.createPlan', () => {
  const dummyValidated = {
    location: { name: 'TestCity' },
    air: { usAqi: 100, pm25: 12 },
    profile: {},
    language: 'en',
    stream: false,
  };

  test('non-streaming request returns JSON result', async () => {
    const geminiService = { generatePlan: jest.fn().mockResolvedValue({ foo: 'bar' }) };
    const controller = createPlanController({ geminiService });
    const req = { body: { ...dummyValidated, stream: false }, headers: { accept: '' } };
    const res = mockResponse();
    const next = jest.fn();

    await controller.createPlan(req, res, next);

    expect(geminiService.generatePlan).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ foo: 'bar' });
    expect(next).not.toHaveBeenCalled();
  });

  test('streaming request writes SSE events', async () => {
    const streamResult = {
      source: 'gemini',
      model: 'x',
      cached: false,
      language: 'en',
      disclaimer: '',
    };
    const geminiService = {
      streamPlan: jest.fn((validated, onChunk) => {
        onChunk('chunk text');
        return Promise.resolve(streamResult);
      }),
    };
    const controller = createPlanController({ geminiService });
    const req = {
      body: { ...dummyValidated, stream: true },
      headers: { accept: 'text/event-stream' },
    };
    const res = mockResponse();
    const next = jest.fn();

    await controller.createPlan(req, res, next);

    expect(geminiService.streamPlan).toHaveBeenCalled();
    expect(res.write).toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  test('upstream error is handled without crashing the request', async () => {
    const geminiService = { generatePlan: jest.fn().mockRejectedValue(new Error('boom')) };
    const controller = createPlanController({ geminiService });
    const req = { body: { ...dummyValidated, stream: false }, headers: { accept: '' } };
    const res = mockResponse();
    res.headersSent = true;
    const next = jest.fn();

    await controller.createPlan(req, res, next);

    const handled = res.write.mock.calls.length > 0 || next.mock.calls.length > 0;
    expect(handled).toBe(true);
  });
});
