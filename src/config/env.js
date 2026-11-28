import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function parsePositiveInt(raw, fallback) {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseOrigins(raw) {
  if (!raw || typeof raw !== 'string') {
    return [];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Reads runtime configuration from environment variables with safe defaults.
 * Never logs or exposes secrets.
 *
 * @returns {object} Immutable configuration object.
 */
export function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const defaultOrigins =
    nodeEnv === 'production' ? [] : ['http://localhost:8080', 'http://127.0.0.1:8080'];
  const configuredOrigins = parseOrigins(process.env.ALLOWED_ORIGINS);

  return Object.freeze({
    port: parsePositiveInt(process.env.PORT, 8080),
    nodeEnv,
    isProduction: nodeEnv === 'production',
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim(),
    allowedOrigins: configuredOrigins.length > 0 ? configuredOrigins : defaultOrigins,
    upstreamTimeoutMs: parsePositiveInt(process.env.UPSTREAM_TIMEOUT_MS, 8000),
    geminiTimeoutMs: parsePositiveInt(process.env.GEMINI_TIMEOUT_MS, 45000),
    airCacheTtlMs: parsePositiveInt(process.env.AIR_CACHE_TTL_SECONDS, 600) * 1000,
    geocodeCacheTtlMs: parsePositiveInt(process.env.GEOCODE_CACHE_TTL_SECONDS, 3600) * 1000,
    aiCacheTtlMs: parsePositiveInt(process.env.AI_CACHE_TTL_SECONDS, 900) * 1000,
    rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60000),
    rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60000),
    rateLimitGeneralMax: parsePositiveInt(process.env.RATE_LIMIT_GENERAL_MAX, 100),
    rateLimitAiMax: parsePositiveInt(process.env.RATE_LIMIT_AI_MAX, 20),
  });
}
