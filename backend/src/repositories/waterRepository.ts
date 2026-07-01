/**
 * Water report repository — the ONLY module that reads/writes `water_reports`.
 * Maps between SQLite rows and the shared `WaterReport` type.
 */

import type { WaterReport } from '@jalrakshak/shared';
import { db } from '../db/database.js';

interface WaterRow {
  id: string;
  village: string;
  district: string;
  lgd_code: string | null;
  source_type: string;
  turbidity: number | null;
  ph: number | null;
  ecoli_present: number | null;
  tds: number | null;
  nitrate: number | null;
  chloride: number | null;
  iron: number | null;
  arsenic: number | null;
  fluoride: number | null;
  observation_notes: string | null;
  reported_at: string;
  reporter_id: string | null;
  synced: number;
}

function rowToWater(r: WaterRow): WaterReport {
  return {
    id: r.id,
    village: r.village,
    district: r.district,
    lgdCode: r.lgd_code ?? undefined,
    sourceType: r.source_type as WaterReport['sourceType'],
    turbidity: r.turbidity ?? undefined,
    ph: r.ph ?? undefined,
    ecoliPresent: r.ecoli_present === null ? undefined : r.ecoli_present === 1,
    tds: r.tds ?? undefined,
    nitrate: r.nitrate ?? undefined,
    chloride: r.chloride ?? undefined,
    iron: r.iron ?? undefined,
    arsenic: r.arsenic ?? undefined,
    fluoride: r.fluoride ?? undefined,
    observationNotes: r.observation_notes ?? undefined,
    reportedAt: r.reported_at,
    reporterId: r.reporter_id ?? undefined,
    synced: r.synced === 1,
  };
}

const upsertStmt = db.prepare(`
  INSERT INTO water_reports (id, village, district, lgd_code, source_type, turbidity,
                             ph, ecoli_present, tds, nitrate, chloride, iron, arsenic,
                             fluoride, observation_notes, reported_at, reporter_id, synced)
  VALUES (@id, @village, @district, @lgd_code, @source_type, @turbidity, @ph,
          @ecoli_present, @tds, @nitrate, @chloride, @iron, @arsenic, @fluoride,
          @observation_notes, @reported_at, @reporter_id, 1)
  ON CONFLICT(id) DO UPDATE SET
    village = excluded.village, district = excluded.district, lgd_code = excluded.lgd_code,
    source_type = excluded.source_type, turbidity = excluded.turbidity, ph = excluded.ph,
    ecoli_present = excluded.ecoli_present, tds = excluded.tds, nitrate = excluded.nitrate,
    chloride = excluded.chloride, iron = excluded.iron, arsenic = excluded.arsenic,
    fluoride = excluded.fluoride, observation_notes = excluded.observation_notes,
    reported_at = excluded.reported_at, reporter_id = excluded.reporter_id, synced = 1
`);

function boolToInt(v: boolean | undefined): number | null {
  return v === undefined ? null : v ? 1 : 0;
}

export const waterRepository = {
  /** Idempotent upsert by client-generated id. Returns true if newly inserted. */
  upsert(w: WaterReport): boolean {
    const existed = db.prepare('SELECT 1 FROM water_reports WHERE id = ?').get(w.id);
    upsertStmt.run({
      id: w.id,
      village: w.village,
      district: w.district,
      lgd_code: w.lgdCode ?? null,
      source_type: w.sourceType,
      turbidity: w.turbidity ?? null,
      ph: w.ph ?? null,
      ecoli_present: boolToInt(w.ecoliPresent),
      tds: w.tds ?? null,
      nitrate: w.nitrate ?? null,
      chloride: w.chloride ?? null,
      iron: w.iron ?? null,
      arsenic: w.arsenic ?? null,
      fluoride: w.fluoride ?? null,
      observation_notes: w.observationNotes ?? null,
      reported_at: w.reportedAt,
      reporter_id: w.reporterId ?? null,
    });
    return !existed;
  },

  list(district?: string): WaterReport[] {
    const rows = district
      ? (db.prepare('SELECT * FROM water_reports WHERE district = ? ORDER BY reported_at DESC').all(district) as WaterRow[])
      : (db.prepare('SELECT * FROM water_reports ORDER BY reported_at DESC').all() as WaterRow[]);
    return rows.map(rowToWater);
  },

  /** Most recent water report for a district, or undefined. */
  latestForDistrict(district: string): WaterReport | undefined {
    const row = db
      .prepare('SELECT * FROM water_reports WHERE district = ? ORDER BY reported_at DESC LIMIT 1')
      .get(district) as WaterRow | undefined;
    return row ? rowToWater(row) : undefined;
  },
};
