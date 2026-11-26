import { validateAirQuery, validateSearchQuery } from '../utils/validators.js';

/**
 * Creates the air quality controller.
 *
 * @param {object} deps
 * @param {object} deps.airQualityService AirQualityService instance.
 * @returns {object} Controller handlers.
 */
export function createAirController({ airQualityService }) {
  return {
    async searchCities(req, res, next) {
      try {
        const query = validateSearchQuery(req.query.q);
        const results = await airQualityService.searchCities(query);
        res.set('Cache-Control', 'public, max-age=300');
        res.json({ results });
      } catch (err) {
        next(err);
      }
    },

    async getAirQuality(req, res, next) {
      try {
        const params = validateAirQuery(req.query);
        const data =
          params.mode === 'coords'
            ? await airQualityService.getAirByCoordinates({
                latitude: params.lat,
                longitude: params.lon,
                name: params.name,
              })
            : await airQualityService.getAirByCity(params.city);

        res.set('Cache-Control', 'public, max-age=180');
        res.json(data);
      } catch (err) {
        next(err);
      }
    },
  };
}
