import { Router } from 'express';
import type { Case } from '@jalrakshak/shared';
import { caseRepository } from '../repositories/caseRepository.js';

export const casesRouter = Router();

// GET /cases?district=Cachar
casesRouter.get('/cases', (req, res) => {
  const district = typeof req.query.district === 'string' ? req.query.district : undefined;
  res.json(caseRepository.list(district));
});

// POST /cases  (single case; sync is the bulk path)
casesRouter.post('/cases', (req, res) => {
  const c = req.body as Case;
  if (!c?.id || !c?.district) {
    return res.status(400).json({ error: 'case requires id and district' });
  }
  const inserted = caseRepository.upsert(c);
  res.status(inserted ? 201 : 200).json({ id: c.id, inserted });
});
