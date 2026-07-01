/**
 * Offline-sync envelope exchanged between the mobile app and the backend.
 *
 * The device pushes everything queued since `lastSyncAt`. The backend dedupes
 * by client-generated `id` (idempotent), stores accepted records, and returns
 * the ids it accepted plus any alerts the device should pull into its inbox.
 */

import type { Case } from './case';
import type { WaterReport } from './water';
import type { Alert } from './alert';

export interface SyncPayload {
  /** ISO 8601 timestamp of the device's previous successful sync, if any. */
  lastSyncAt?: string;
  reporterId: string;
  cases: Case[];
  waterReports: WaterReport[];
}

export interface SyncResponse {
  /** Server time; the device stores this as its next `lastSyncAt`. */
  syncedAt: string;
  /** Ids the backend accepted (device marks these `synced = true`). */
  acceptedCaseIds: string[];
  acceptedWaterReportIds: string[];
  /** Alerts relevant to this reporter's districts, to show in the inbox. */
  alerts: Alert[];
}
