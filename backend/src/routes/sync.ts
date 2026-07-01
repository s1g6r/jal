import { Router } from 'express';
import type { SyncPayload, SyncResponse } from '@jalrakshak/shared';
import { caseRepository } from '../repositories/caseRepository.js';
import { waterRepository } from '../repositories/waterRepository.js';
import { alertRepository } from '../repositories/alertRepository.js';
import { assessDistrict } from '../services/predictionService.js';
import { maybeCreateAlert } from '../services/alertService.js';

export const syncRouter = Router();

/**
 * POST /sync — the offline device pushes everything queued.
 *  1. Idempotent upsert of cases + water (dedupe by client id).
 *  2. Re-assess risk for every district touched by this payload, creating alerts
 *     if warranted.
 *  3. Return accepted ids + alerts for those districts (the mobile inbox).
 */
syncRouter.post('/sync', async (req, res, next) => {
  try {
    const payload = req.body as SyncPayload;
    const cases = payload?.cases ?? [];
    const waterReports = payload?.waterReports ?? [];

    const acceptedCaseIds: string[] = [];
    for (const c of cases) {
      caseRepository.upsert(c);
      acceptedCaseIds.push(c.id);
    }
    const acceptedWaterReportIds: string[] = [];
    for (const w of waterReports) {
      waterRepository.upsert(w);
      acceptedWaterReportIds.push(w.id);
    }

    const districts = Array.from(
      new Set([...cases, ...waterReports].map((r) => r.district).filter(Boolean))
    );

    // Re-assess each touched district (best-effort; failures don't block sync).
    for (const district of districts) {
      try {
        const risk = await assessDistrict(district);
        maybeCreateAlert(risk);
      } catch (err) {
        console.warn(`[sync] assessment failed for ${district}: ${(err as Error).message}`);
      }
    }

    const response: SyncResponse = {
      syncedAt: new Date().toISOString(),
      acceptedCaseIds,
      acceptedWaterReportIds,
      alerts: alertRepository.forDistricts(districts),
    };
    res.json(response);
  } catch (err) {
    next(err);
  }
});
