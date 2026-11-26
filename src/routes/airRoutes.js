import { Router } from 'express';

/**
 * Creates `/api/air` router.
 *
 * @param {object} airController Air controller handlers.
 * @returns {Router}
 */
export function createAirRouter(airController) {
  const router = Router();
  router.get('/search', airController.searchCities);
  router.get('/', airController.getAirQuality);
  return router;
}
