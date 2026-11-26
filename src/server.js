import { createApp } from './app.js';
import { getEnvConfig } from './config/env.js';
import { logger } from './utils/logger.js';

const config = getEnvConfig();
const app = createApp({ config });

const server = app.listen(config.port, () => {
  logger.info('Smogwise server started.', {
    port: config.port,
    nodeEnv: config.nodeEnv,
    geminiConfigured: Boolean(config.geminiApiKey),
  });
});

function shutdown(signal) {
  logger.info('Shutdown signal received; closing server.', { signal });
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
