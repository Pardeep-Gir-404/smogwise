import { Router } from 'express';

/**
 * Creates `/api/impact` router.
 *
 * @param {object} impactController Impact controller handlers.
 * @returns {Router}
 */
export function createImpactRouter(impactController) {
  const router = Router();
  router.post('/', impactController.calculate);
  return router;
}
