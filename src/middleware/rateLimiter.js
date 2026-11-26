import rateLimit from 'express-rate-limit';

function buildLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message,
      },
    });
  };
}

/**
 * Creates general and AI-specific rate limiters.
 *
 * @param {object} config Environment configuration.
 * @returns {{ generalLimiter: Function, aiLimiter: Function }}
 */
export function createRateLimiters(config) {
  const generalLimiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitGeneralMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: buildLimitHandler('Too many requests. Please wait a moment and try again.'),
  });

  const aiLimiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitAiMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: buildLimitHandler(
      'AI request limit reached. Please pause briefly before generating another plan or reply.'
    ),
  });

  return { generalLimiter, aiLimiter };
}
