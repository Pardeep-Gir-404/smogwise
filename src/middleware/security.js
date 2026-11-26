import cors from 'cors';
import helmet from 'helmet';
import { AppError } from '../utils/errors.js';

const PERMISSIONS_POLICY_VALUE =
  'camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=()';

/**
 * Configures Helmet with strict CSP, Referrer-Policy, and security headers.
 *
 * @returns {Function} Express middleware.
 */
export function createHelmetMiddleware() {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'no-referrer' },
  });
}

/**
 * Sets privacy-preserving Permissions-Policy headers on every HTTP response.
 *
 * @returns {Function} Express middleware.
 */
export function createPrivacyHeadersMiddleware() {
  return (_req, res, next) => {
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY_VALUE);
    next();
  };
}

/**
 * Configures CORS allow-list middleware.
 *
 * @param {Array<string>} allowedOrigins List of allowed origins.
 * @returns {Function} Express middleware.
 */
export function createCorsMiddleware(allowedOrigins) {
  const allowSet = new Set(allowedOrigins);

  return cors({
    origin(origin, callback) {
      if (!origin || allowSet.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError('Origin not allowed by CORS policy.', 403, 'CORS_FORBIDDEN'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    maxAge: 600,
  });
}
