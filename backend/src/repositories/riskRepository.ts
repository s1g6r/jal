/**
 * District-risk repository — stores the latest DistrictRisk per district-week and
 * exposes the current risk map for the dashboard.
 */

import type { DistrictRisk } from '@jalrakshak/shared';
import { db } from '../db/database.js';

interface RiskRow {
  district: string;
  week: string;
  lgd_code: string | null;
  risk_level: string;
  probability: number;
  top_factors: string;
  model_version: string;
  is_fallback: number;
  created_at: string;
}

function rowToRisk(r: RiskRow): DistrictRisk {
  return {
    district: r.district,
    lgdCode: r.lgd_code ?? undefined,
    week: r.week,
    riskLevel: r.risk_level as DistrictRisk['riskLevel'],
    probability: r.probability,
    topFactors: JSON.parse(r.top_factors) as string[],
    modelVersion: r.model_version,
    isFallback: r.is_fallback === 1,
  };
}

const upsertStmt = db.prepare(`
  INSERT INTO district_risk (district, week, lgd_code, risk_level, probability,
                             top_factors, model_version, is_fallback, created_at)
  VALUES (@district, @week, @lgd_code, @risk_level, @probability, @top_factors,
          @model_version, @is_fallback, @created_at)
  ON CONFLICT(district, week) DO UPDATE SET
    lgd_code = excluded.lgd_code, risk_level = excluded.risk_level,
    probability = excluded.probability, top_factors = excluded.top_factors,
    model_version = excluded.model_version, is_fallback = excluded.is_fallback,
    created_at = excluded.created_at
`);

export const riskRepository = {
  upsert(risk: DistrictRisk): void {
    upsertStmt.run({
      district: risk.district,
      week: risk.week,
      lgd_code: risk.lgdCode ?? null,
      risk_level: risk.riskLevel,
      probability: risk.probability,
      top_factors: JSON.stringify(risk.topFactors),
      model_version: risk.modelVersion,
      is_fallback: risk.isFallback ? 1 : 0,
      created_at: new Date().toISOString(),
    });
  },

  /** Latest risk row per district (most recent week), for the dashboard map. */
  latestPerDistrict(): DistrictRisk[] {
    const rows = db
      .prepare(
        `SELECT dr.* FROM district_risk dr
         JOIN (SELECT district, MAX(week) AS mweek FROM district_risk GROUP BY district) m
           ON dr.district = m.district AND dr.week = m.mweek
         ORDER BY dr.probability DESC`
      )
      .all() as RiskRow[];
    return rows.map(rowToRisk);
  },

  /** Full history for one district (trend lines). */
  historyForDistrict(district: string): DistrictRisk[] {
    const rows = db
      .prepare('SELECT * FROM district_risk WHERE district = ? ORDER BY week ASC')
      .all(district) as RiskRow[];
    return rows.map(rowToRisk);
  },
};
