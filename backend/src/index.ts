/**
 * JalRakshak backend — Express API bootstrap.
 *
 * Mounts the sync / cases / water / predict / risk / alerts routers over a
 * SQLite-backed repository layer. Includes a tiny CORS shim (so the dashboard
 * browser app can call it) without adding a dependency.
 *
 * Framing: this API serves ADVISORY early-warning decision support. Risk scores
 * come from the ML service, with a transparent rule-layer fallback.
 */

import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { config } from './config.js';
import { initSchema } from './db/database.js';

import { syncRouter } from './routes/sync.js';
import { casesRouter } from './routes/cases.js';
import { waterRouter } from './routes/water.js';
import { predictRouter } from './routes/predict.js';
import { riskRouter } from './routes/risk.js';
import { alertsRouter } from './routes/alerts.js';
import { languageRouter } from './routes/language.js';

initSchema();

const app = express();
app.use(express.json({ limit: '2mb' }));

// Minimal CORS (demo): allow any origin for GET/POST. Lock down for production.
app.use((req: Request, res: Response, next: NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    mlServiceUrl: config.mlServiceUrl,
    note: 'Advisory decision support; not a guaranteed predictor.',
  });
});

app.use(syncRouter);
app.use(casesRouter);
app.use(waterRouter);
app.use(predictRouter);
app.use(riskRouter);
app.use(alertsRouter);
app.use(languageRouter);

// Centralized error handler.
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[error]', err);
  res.status(500).json({ error: err.message });
});

app.listen(config.port, () => {
  console.log(`JalRakshak backend listening on http://127.0.0.1:${config.port}`);
  console.log(`  ML service: ${config.mlServiceUrl}`);
});
