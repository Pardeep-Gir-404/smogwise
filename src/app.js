import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import { BODY_LIMIT } from './config/constants.js';
import { getEnvConfig } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRateLimiters } from './middleware/rateLimiter.js';
import {
  createCorsMiddleware,
  createHelmetMiddleware,
  createPrivacyHeadersMiddleware,
} from './middleware/security.js';
import { createApiRouter } from './routes/apiRoutes.js';
import { createAirQualityService } from './services/airQualityService.js';
import { createGeminiService } from './services/geminiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

function createServices(config, overrides) {
  const airQualityService =
    overrides.airQualityService ||
    createAirQualityService({
      timeoutMs: config.upstreamTimeoutMs,
      airCacheTtlMs: config.airCacheTtlMs,
      geocodeCacheTtlMs: config.geocodeCacheTtlMs,
      fetchFn: overrides.fetchFn,
    });

  const geminiService =
    overrides.geminiService ||
    createGeminiService({
      apiKey: config.geminiApiKey,
      model: config.geminiModel,
      timeoutMs: config.geminiTimeoutMs,
      cacheTtlMs: config.aiCacheTtlMs,
      client: overrides.geminiClient,
    });

  return { airQualityService, geminiService };
}

function mountStaticFrontend(app, isProduction) {
  app.use(
    express.static(PUBLIC_DIR, {
      etag: true,
      maxAge: isProduction ? '1h' : 0,
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });
}

/**
 * Builds and configures the Express application without binding a network port.
 *
 * @param {object} [overrides] Optional dependency/config overrides for testing.
 * @returns {import('express').Express} Configured Express app.
 */
export function createApp(overrides = {}) {
  const config = overrides.config || getEnvConfig();
  const { airQualityService, geminiService } = createServices(config, overrides);
  const { generalLimiter, aiLimiter } = createRateLimiters(config);

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(createHelmetMiddleware());
  app.use(createPrivacyHeadersMiddleware());
  app.use(createCorsMiddleware(config.allowedOrigins));
  app.use(
    compression({
      filter: (req, res) =>
        (req.headers.accept || '').includes('text/event-stream')
          ? false
          : compression.filter(req, res),
    })
  );
  app.use(express.json({ limit: BODY_LIMIT }));
  app.use('/api', generalLimiter);
  app.use('/api', createApiRouter({ airQualityService, geminiService, aiLimiter }));
  app.use('/api', notFoundHandler);

  mountStaticFrontend(app, config.isProduction);
  app.use(errorHandler);
  return app;
}
