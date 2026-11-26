import { Router } from 'express';

/**
 * Creates `/api/health` router.
 *
 * @param {object} healthController Health controller handlers.
 * @returns {Router}
 */
export function createHealthRouter(healthController) {
  const router = Router();
  router.get('/', healthController.getHealth);
  return router;
}
