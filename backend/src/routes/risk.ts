import { Router } from 'express';
import { riskRepository } from '../repositories/riskRepository.js';

export const riskRouter = Router();

// GET /risk  -> latest DistrictRisk per district (dashboard map + hotspot table)
riskRouter.get('/risk', (_req, res) => {
  res.json(riskRepository.latestPerDistrict());
});

// GET /risk/:district -> full weekly history (trend lines / drill-down)
riskRouter.get('/risk/:district', (req, res) => {
  res.json(riskRepository.historyForDistrict(req.params.district));
});
