import { calculateImpact } from '../services/impactService.js';
import { validateImpactRequest } from '../utils/validators.js';

/**
 * Creates the impact calculator controller.
 *
 * @returns {object} Controller handlers.
 */
export function createImpactController() {
  return {
    calculate(req, res, next) {
      try {
        const validated = validateImpactRequest(req.body);
        const result = calculateImpact(validated);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
