import { Router } from 'express';
import { createAirController } from '../controllers/airController.js';
import { createHealthController } from '../controllers/healthController.js';
import { createImpactController } from '../controllers/impactController.js';
import { createPlanController } from '../controllers/planController.js';
import { createAirRouter } from './airRoutes.js';
import { createHealthRouter } from './healthRoutes.js';
import { createImpactRouter } from './impactRoutes.js';
import { createPlanRouter } from './planRoutes.js';

/**
 * Assembles all `/api` sub-routers with injected services and rate limiters.
 *
 * @param {object} deps
 * @param {object} deps.airQualityService
 * @param {object} deps.geminiService
 * @param {Function} deps.aiLimiter
 * @returns {Router}
 */
export function createApiRouter({ airQualityService, geminiService, aiLimiter }) {
  const router = Router();

  const healthController = createHealthController({ geminiService });
  const airController = createAirController({ airQualityService });
  const impactController = createImpactController();
  const planController = createPlanController({ geminiService });

  router.use('/health', createHealthRouter(healthController));
  router.use('/air', createAirRouter(airController));
  router.use('/impact', createImpactRouter(impactController));
  router.use('/', createPlanRouter(planController, aiLimiter));

  return router;
}
