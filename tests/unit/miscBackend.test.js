import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { getEnvConfig } from '../../src/config/env.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { logger } from '../../src/utils/logger.js';

describe('Config, logger, errorHandler, and SPA static serving', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  test('env config parses custom origins and numeric overrides', () => {
    process.env.NODE_ENV = 'production';
    process.env.ALLOWED_ORIGINS = 'https://smogwise.app, https://www.smogwise.app';
    process.env.PORT = '9090';

    const cfg = getEnvConfig();
    expect(cfg.isProduction).toBe(true);
    expect(cfg.port).toBe(9090);
    expect(cfg.allowedOrigins).toEqual(['https://smogwise.app', 'https://www.smogwise.app']);
  });

  test('logger writes JSON outside test env and errorHandler masks unexpected errors', () => {
    process.env.NODE_ENV = 'development';
    const stdoutSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);

    logger.info('started', { port: 8080 });
    logger.warn('warning');
    logger.error('failure');

    expect(stdoutSpy).toHaveBeenCalled();
    expect(stderrSpy).toHaveBeenCalledTimes(2);

    const jsonMock = jest.fn();
    const statusMock = jest.fn(() => ({ json: jsonMock }));
    errorHandler(new Error('secret db crash'), {}, { status: statusMock }, () => {});

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred. Please try again.',
      },
    });
  });

  test('serves index.html for root and SPA fallback routes', async () => {
    const app = createApp();
    const res = await request(app).get('/unknown-ui-route');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Smogwise');
  });
});
