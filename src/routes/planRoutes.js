import { Router } from 'express';

/**
 * Creates AI plan and chat router mounted under `/api`.
 *
 * @param {object} planController Plan/chat controller handlers.
 * @param {Function} aiLimiter Rate limiter for AI endpoints.
 * @returns {Router}
 */
export function createPlanRouter(planController, aiLimiter) {
  const router = Router();
  router.post('/plan', aiLimiter, planController.createPlan);
  router.post('/chat', aiLimiter, planController.chat);
  return router;
}
