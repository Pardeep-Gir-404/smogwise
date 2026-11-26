const REDACTED_KEYS = new Set([
  'apikey',
  'geminiapikey',
  'authorization',
  'secret',
  'token',
  'message',
  'notes',
  'profile',
  'history',
  'city',
  'location',
  'prompt',
  'reply',
  'plantext',
  'userinput',
]);

function sanitiseMeta(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return undefined;
  }
  const safe = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      safe[key] = '[REDACTED]';
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      safe[key] = value;
    } else if (typeof value === 'string') {
      safe[key] = value.slice(0, 64);
    }
  }
  return Object.keys(safe).length > 0 ? safe : undefined;
}

function writeLog(stream, level, message, meta) {
  if (process.env.NODE_ENV === 'test') {
    return;
  }
  const safeMeta = sanitiseMeta(meta);
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(safeMeta ? { meta: safeMeta } : {}),
  };
  stream.write(`${JSON.stringify(entry)}\n`);
}

/**
 * Structured privacy-safe logger that redacts secrets and user inputs and avoids console.log.
 */
export const logger = {
  /**
   * Logs an informational event.
   * @param {string} message Log message.
   * @param {object} [meta] Safe operational metadata.
   */
  info(message, meta) {
    writeLog(process.stdout, 'info', message, meta);
  },

  /**
   * Logs a warning event.
   * @param {string} message Log message.
   * @param {object} [meta] Safe operational metadata.
   */
  warn(message, meta) {
    writeLog(process.stderr, 'warn', message, meta);
  },

  /**
   * Logs an error event.
   * @param {string} message Log message.
   * @param {object} [meta] Safe operational metadata.
   */
  error(message, meta) {
    writeLog(process.stderr, 'error', message, meta);
  },
};
