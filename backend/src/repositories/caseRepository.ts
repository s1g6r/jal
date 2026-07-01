/**
 * Case repository — the ONLY module that reads/writes the `cases` table.
 * Maps between SQLite rows and the shared `Case` type.
 */

import type { Case, CaseSymptoms } from '@jalrakshak/shared';
import { db } from '../db/database.js';

interface CaseRow {
  id: string;
  patient_age_band: string;
  sex: string;
  village: string;
  district: string;
  lgd_code: string | null;
  symptoms: string;
  suspected_disease: string | null;
  reported_at: string;
  reporter_id: string;
  synced: number;
}

function rowToCase(r: CaseRow): Case {
  return {
    id: r.id,
    patientAgeBand: r.patient_age_band as Case['patientAgeBand'],
    sex: r.sex as Case['sex'],
    village: r.village,
    district: r.district,
    lgdCode: r.lgd_code ?? undefined,
    symptoms: JSON.parse(r.symptoms) as CaseSymptoms,
    suspectedDisease: (r.suspected_disease as Case['suspectedDisease']) ?? undefined,
    reportedAt: r.reported_at,
    reporterId: r.reporter_id,
    synced: r.synced === 1,
  };
}

const upsertStmt = db.prepare(`
  INSERT INTO cases (id, patient_age_band, sex, village, district, lgd_code,
                     symptoms, suspected_disease, reported_at, reporter_id, synced)
  VALUES (@id, @patient_age_band, @sex, @village, @district, @lgd_code,
          @symptoms, @suspected_disease, @reported_at, @reporter_id, 1)
  ON CONFLICT(id) DO UPDATE SET
    patient_age_band = excluded.patient_age_band,
    sex = excluded.sex,
    village = excluded.village,
    district = excluded.district,
    lgd_code = excluded.lgd_code,
    symptoms = excluded.symptoms,
    suspected_disease = excluded.suspected_disease,
    reported_at = excluded.reported_at,
    reporter_id = excluded.reporter_id,
    synced = 1
`);

export const caseRepository = {
  /** Idempotent upsert by client-generated id. Returns true if newly inserted. */
  upsert(c: Case): boolean {
    const existed = db.prepare('SELECT 1 FROM cases WHERE id = ?').get(c.id);
    upsertStmt.run({
      id: c.id,
      patient_age_band: c.patientAgeBand,
      sex: c.sex,
      village: c.village,
      district: c.district,
      lgd_code: c.lgdCode ?? null,
      symptoms: JSON.stringify(c.symptoms),
      suspected_disease: c.suspectedDisease ?? null,
      reported_at: c.reportedAt,
      reporter_id: c.reporterId,
    });
    return !existed;
  },

  list(district?: string): Case[] {
    const rows = district
      ? (db.prepare('SELECT * FROM cases WHERE district = ? ORDER BY reported_at DESC').all(district) as CaseRow[])
      : (db.prepare('SELECT * FROM cases ORDER BY reported_at DESC').all() as CaseRow[]);
    return rows.map(rowToCase);
  },

  /** Count water-borne cases in a district within [sinceIso, untilIso). */
  countInWindow(district: string, sinceIso: string, untilIso: string): number {
    const row = db
      .prepare(
        'SELECT COUNT(*) AS n FROM cases WHERE district = ? AND reported_at >= ? AND reported_at < ?'
      )
      .get(district, sinceIso, untilIso) as { n: number };
    return row.n;
  },
};
