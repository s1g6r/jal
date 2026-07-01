import { Router } from 'express';
import type { WaterReport } from '@jalrakshak/shared';
import { waterRepository } from '../repositories/waterRepository.js';

export const waterRouter = Router();

// GET /water?district=Cachar
waterRouter.get('/water', (req, res) => {
  const district = typeof req.query.district === 'string' ? req.query.district : undefined;
  res.json(waterRepository.list(district));
});

// POST /water  (single report; sync is the bulk path)
waterRouter.post('/water', (req, res) => {
  const w = req.body as WaterReport;
  if (!w?.id || !w?.district) {
    return res.status(400).json({ error: 'water report requires id and district' });
  }
  const inserted = waterRepository.upsert(w);
  res.status(inserted ? 201 : 200).json({ id: w.id, inserted });
});
