import { validateChatRequest, validatePlanRequest } from '../utils/validators.js';

function writeSseEvent(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function initSseHeaders(res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

/**
 * Creates the AI plan and follow-up chat controller.
 *
 * @param {object} deps
 * @param {object} deps.geminiService GeminiService instance.
 * @returns {object} Controller handlers.
 */
export function createPlanController({ geminiService }) {
  return {
    async createPlan(req, res, next) {
      try {
        const validated = validatePlanRequest(req.body);
        const wantsStream =
          validated.stream || (req.headers.accept || '').includes('text/event-stream');

        if (!wantsStream) {
          const result = await geminiService.generatePlan(validated);
          res.json(result);
          return;
        }

        initSseHeaders(res);
        writeSseEvent(res, 'meta', { status: 'streaming' });

        const result = await geminiService.streamPlan(validated, (chunkText) => {
          writeSseEvent(res, 'chunk', { text: chunkText });
        });

        writeSseEvent(res, 'done', {
          source: result.source,
          model: result.model,
          cached: result.cached,
          language: result.language,
          disclaimer: result.disclaimer,
        });
        res.end();
      } catch (err) {
        if (res.headersSent) {
          writeSseEvent(res, 'error', { message: 'Unable to complete stream.' });
          res.end();
          return;
        }
        next(err);
      }
    },

    async chat(req, res, next) {
      try {
        const validated = validateChatRequest(req.body);
        const result = await geminiService.generateChatReply(validated);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
