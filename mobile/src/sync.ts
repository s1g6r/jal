/**
 * Sync service — pushes unsynced local reports to the backend /sync endpoint and
 * pulls back alerts. Best-effort: any network failure leaves local data intact
 * (still synced = 0) so nothing is ever lost when offline.
 */

import { caseRepo, waterRepo, alertRepo } from './repo';
import type { SyncPayload, SyncResponse } from './types';

/** fetch with a manual timeout (Hermes lacks AbortSignal.timeout on older RN). */
async function fetchWithTimeout(url: string, opts: RequestInit, ms = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface SyncResult {
  pushedCases: number;
  pushedWater: number;
  alerts: number;
}

export async function runSync(
  backendUrl: string,
  reporterId: string,
  lastSyncAt?: string
): Promise<SyncResult> {
  const cases = caseRepo.unsynced();
  const waterReports = waterRepo.unsynced();

  const payload: SyncPayload = { lastSyncAt, reporterId, cases, waterReports };

  const res = await fetchWithTimeout(`${backendUrl}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Sync failed: HTTP ${res.status}`);

  const data = (await res.json()) as SyncResponse;
  caseRepo.markSynced(data.acceptedCaseIds ?? []);
  waterRepo.markSynced(data.acceptedWaterReportIds ?? []);
  alertRepo.upsertMany(data.alerts ?? []);

  return {
    pushedCases: data.acceptedCaseIds?.length ?? 0,
    pushedWater: data.acceptedWaterReportIds?.length ?? 0,
    alerts: data.alerts?.length ?? 0,
  };
}
