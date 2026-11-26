/**
 * Creates the health check controller.
 *
 * @param {object} deps
 * @param {object} deps.geminiService Gemini service instance.
 * @returns {object} Controller handlers.
 */
export function createHealthController({ geminiService }) {
  return {
    getHealth(_req, res) {
      res.json({
        status: 'ok',
        geminiConfigured: geminiService.isConfigured(),
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    },
  };
}
