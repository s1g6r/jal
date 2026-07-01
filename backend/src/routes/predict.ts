import { Router } from 'express';
import type { PredictFeatures } from '@jalrakshak/shared';
import {
  assessDistrict,
  predictFromFeatures,
} from '../services/predictionService.js';
import { riskRepository } from '../repositories/riskRepository.js';
import { maybeCreateAlert } from '../services/alertService.js';
import { isoWeek } from '../util/isoWeek.js';

export const predictRouter = Router();

const FEATURE_KEYS = [
  'ecoliPresent', 'turbidity', 'ph', 'tds', 'nitrate', 'chloride', 'iron',
  'arsenic', 'fluoride', 'rainfall7d', 'rainfall30d', 'month', 'isMonsoon',
  'recentCaseCount', 'caseCountTrend', 'population', 'sanitationCoverage',
];

/**
 * POST /predict
 *   { district, week? }                  -> build features from stored data
 *   { district, week?, ...features }     -> proxy the given features to ML
 * Always persists the risk and (if warranted) creates an alert.
 * Response: { risk, alert }.
 */
predictRouter.post('/predict', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    if (!body.district) {
      return res.status(400).json({ error: 'district is required' });
    }
    const hasFeatures = FEATURE_KEYS.some((k) => body[k] !== undefined);

    const risk = hasFeatures
      ? await (async () => {
          const features: PredictFeatures = { ...body, week: body.week ?? isoWeek() };
          const r = await predictFromFeatures(features);
          riskRepository.upsert(r);
          return r;
        })()
      : await assessDistrict(body.district, body.week);

    const alert = maybeCreateAlert(risk);
    res.json({ risk, alert });
  } catch (err) {
    next(err);
  }
});
