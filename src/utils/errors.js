/**
 * Base operational application error carrying HTTP status and structured code.
 */
export class AppError extends Error {
  /**
   * @param {string} message Human-readable safe message.
   * @param {number} [statusCode=500] HTTP status code.
   * @param {string} [code='INTERNAL_ERROR'] Machine-readable error code.
   * @param {Array<string>} [details] Optional validation details.
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * Validation error (HTTP 400).
 */
export class ValidationError extends AppError {
  /**
   * @param {string} message Summary error message.
   * @param {Array<string>} [details=[]] Specific field validation errors.
   */
  constructor(message, details = []) {
    super(message, 400, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

/**
 * Upstream dependency error (HTTP 502).
 */
export class UpstreamError extends AppError {
  /**
   * @param {string} message Safe error message for clients.
   */
  constructor(message) {
    super(message, 502, 'UPSTREAM_ERROR');
    this.name = 'UpstreamError';
  }
}
