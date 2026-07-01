import { Router } from 'express';
import { alertRepository } from '../repositories/alertRepository.js';

export const alertsRouter = Router();

// GET /alerts?district=Cachar&acknowledged=false
alertsRouter.get('/alerts', (req, res) => {
  const district = typeof req.query.district === 'string' ? req.query.district : undefined;
  let acknowledged: boolean | undefined;
  if (req.query.acknowledged === 'true') acknowledged = true;
  if (req.query.acknowledged === 'false') acknowledged = false;
  res.json(alertRepository.list({ district, acknowledged }));
});

// POST /alerts/:id/ack -> mark acknowledged
alertsRouter.post('/alerts/:id/ack', (req, res) => {
  const ok = alertRepository.acknowledge(req.params.id);
  if (!ok) return res.status(404).json({ error: 'alert not found' });
  res.json({ id: req.params.id, acknowledged: true });
});
