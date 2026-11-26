import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

/**
 * Handles unmatched API routes with structured 404 JSON.
 *
 * @param {object} req Express request.
 * @param {object} res Express response.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} was not found.`,
    },
  });
}

/**
 * Central Express error handler. Never exposes stack traces or internal secrets to clients.
 *
 * @param {Error} err Thrown or forwarded error.
 * @param {object} _req Express request.
 * @param {object} res Express response.
 * @param {Function} _next Next middleware.
 */
export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the maximum allowed size.',
      },
    });
    return;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  logger.error('Unhandled server error.', { name: err?.name || 'Error' });
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred. Please try again.',
    },
  });
}
