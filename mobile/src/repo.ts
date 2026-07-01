/**
 * Local repository over the expo-sqlite store. The UI and sync service go through
 * these functions; nothing else touches SQL.
 */

import { db } from './db';
import type { Case, WaterReport, Alert } from './types';

// ---- rows as stored (flat) ----
interface CaseRow {
  id: string;
  patientAgeBand: string;
  sex: string;
  village: string;
  district: string;
  symptoms: string;
  suspectedDisease: string | null;
  reportedAt: string;
  reporterId: string;
  synced: number;
}
interface WaterRow {
  id: string;
  village: string;
  district: string;
  sourceType: string;
  turbidity: number | null;
  ph: number | null;
  ecoliPresent: number | null;
  tds: number | null;
  observationNotes: string | null;
  reportedAt: string;
  reporterId: string | null;
  synced: number;
}
interface AlertRow {
  id: string;
  district: string;
  riskLevel: string;
  message: string;
  createdAt: string;
  acknowledged: number;
}

function caseRowToCase(r: CaseRow): Case {
  return {
    id: r.id,
    patientAgeBand: r.patientAgeBand as Case['patientAgeBand'],
    sex: r.sex as Case['sex'],
    village: r.village,
    district: r.district,
    symptoms: JSON.parse(r.symptoms),
    suspectedDisease: (r.suspectedDisease as Case['suspectedDisease']) ?? undefined,
    reportedAt: r.reportedAt,
    reporterId: r.reporterId,
    synced: r.synced === 1,
  };
}
function waterRowToWater(r: WaterRow): WaterReport {
  return {
    id: r.id,
    village: r.village,
    district: r.district,
    sourceType: r.sourceType as WaterReport['sourceType'],
    turbidity: r.turbidity ?? undefined,
    ph: r.ph ?? undefined,
    ecoliPresent: r.ecoliPresent === null ? undefined : r.ecoliPresent === 1,
    tds: r.tds ?? undefined,
    observationNotes: r.observationNotes ?? undefined,
    reportedAt: r.reportedAt,
    reporterId: r.reporterId ?? undefined,
    synced: r.synced === 1,
  };
}

export const caseRepo = {
  insert(c: Case): void {
    db.runSync(
      `INSERT OR REPLACE INTO cases
       (id, patientAgeBand, sex, village, district, symptoms, suspectedDisease, reportedAt, reporterId, synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        c.id, c.patientAgeBand, c.sex, c.village, c.district,
        JSON.stringify(c.symptoms), c.suspectedDisease ?? null,
        c.reportedAt, c.reporterId, c.synced ? 1 : 0,
      ]
    );
  },
  all(): Case[] {
    return (db.getAllSync('SELECT * FROM cases ORDER BY reportedAt DESC') as CaseRow[]).map(caseRowToCase);
  },
  unsynced(): Case[] {
    return (db.getAllSync('SELECT * FROM cases WHERE synced = 0') as CaseRow[]).map(caseRowToCase);
  },
  markSynced(ids: string[]): void {
    for (const id of ids) db.runSync('UPDATE cases SET synced = 1 WHERE id = ?', [id]);
  },
};

export const waterRepo = {
  insert(w: WaterReport): void {
    db.runSync(
      `INSERT OR REPLACE INTO water_reports
       (id, village, district, sourceType, turbidity, ph, ecoliPresent, tds, observationNotes, reportedAt, reporterId, synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        w.id, w.village, w.district, w.sourceType,
        w.turbidity ?? null, w.ph ?? null,
        w.ecoliPresent === undefined ? null : w.ecoliPresent ? 1 : 0,
        w.tds ?? null, w.observationNotes ?? null,
        w.reportedAt, w.reporterId ?? null, w.synced ? 1 : 0,
      ]
    );
  },
  all(): WaterReport[] {
    return (db.getAllSync('SELECT * FROM water_reports ORDER BY reportedAt DESC') as WaterRow[]).map(waterRowToWater);
  },
  unsynced(): WaterReport[] {
    return (db.getAllSync('SELECT * FROM water_reports WHERE synced = 0') as WaterRow[]).map(waterRowToWater);
  },
  markSynced(ids: string[]): void {
    for (const id of ids) db.runSync('UPDATE water_reports SET synced = 1 WHERE id = ?', [id]);
  },
};

export const alertRepo = {
  upsertMany(alerts: Alert[]): void {
    for (const a of alerts) {
      db.runSync(
        `INSERT OR REPLACE INTO alerts (id, district, riskLevel, message, createdAt, acknowledged)
         VALUES (?, ?, ?, ?, ?, COALESCE((SELECT acknowledged FROM alerts WHERE id = ?), ?))`,
        [a.id, a.district, a.riskLevel, a.message, a.createdAt, a.id, a.acknowledged ? 1 : 0]
      );
    }
  },
  all(): Alert[] {
    return (db.getAllSync('SELECT * FROM alerts ORDER BY createdAt DESC') as AlertRow[]).map((r) => ({
      id: r.id,
      district: r.district,
      riskLevel: r.riskLevel as Alert['riskLevel'],
      message: r.message,
      createdAt: r.createdAt,
      acknowledged: r.acknowledged === 1,
    }));
  },
  acknowledge(id: string): void {
    db.runSync('UPDATE alerts SET acknowledged = 1 WHERE id = ?', [id]);
  },
  unreadCount(): number {
    const row = db.getFirstSync('SELECT COUNT(*) AS n FROM alerts WHERE acknowledged = 0') as { n: number };
    return row?.n ?? 0;
  },
};

export function pendingCount(): number {
  const c = db.getFirstSync('SELECT COUNT(*) AS n FROM cases WHERE synced = 0') as { n: number };
  const w = db.getFirstSync('SELECT COUNT(*) AS n FROM water_reports WHERE synced = 0') as { n: number };
  return (c?.n ?? 0) + (w?.n ?? 0);
}
