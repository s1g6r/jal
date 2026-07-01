/**
 * Alert repository — reads/writes the `alerts` table.
 */

import type { Alert } from '@jalrakshak/shared';
import { db } from '../db/database.js';

interface AlertRow {
  id: string;
  district: string;
  lgd_code: string | null;
  risk_level: string;
  message: string;
  created_at: string;
  acknowledged: number;
  is_fallback: number | null;
  lang: string | null;
}

function rowToAlert(r: AlertRow): Alert {
  return {
    id: r.id,
    district: r.district,
    lgdCode: r.lgd_code ?? undefined,
    riskLevel: r.risk_level as Alert['riskLevel'],
    message: r.message,
    createdAt: r.created_at,
    acknowledged: r.acknowledged === 1,
    isFallback: r.is_fallback === null ? undefined : r.is_fallback === 1,
    lang: r.lang ?? undefined,
  };
}

const insertStmt = db.prepare(`
  INSERT INTO alerts (id, district, lgd_code, risk_level, message, created_at,
                      acknowledged, is_fallback, lang)
  VALUES (@id, @district, @lgd_code, @risk_level, @message, @created_at,
          @acknowledged, @is_fallback, @lang)
`);

export const alertRepository = {
  insert(a: Alert): void {
    insertStmt.run({
      id: a.id,
      district: a.district,
      lgd_code: a.lgdCode ?? null,
      risk_level: a.riskLevel,
      message: a.message,
      created_at: a.createdAt,
      acknowledged: a.acknowledged ? 1 : 0,
      is_fallback: a.isFallback === undefined ? null : a.isFallback ? 1 : 0,
      lang: a.lang ?? null,
    });
  },

  list(opts: { district?: string; acknowledged?: boolean } = {}): Alert[] {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (opts.district) {
      clauses.push('district = ?');
      params.push(opts.district);
    }
    if (opts.acknowledged !== undefined) {
      clauses.push('acknowledged = ?');
      params.push(opts.acknowledged ? 1 : 0);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM alerts ${where} ORDER BY created_at DESC`)
      .all(...params) as AlertRow[];
    return rows.map(rowToAlert);
  },

  /** True if an alert for this district already exists today (dedupe guard). */
  existsRecent(district: string, sinceIso: string): boolean {
    const row = db
      .prepare('SELECT 1 FROM alerts WHERE district = ? AND created_at >= ? LIMIT 1')
      .get(district, sinceIso);
    return !!row;
  },

  acknowledge(id: string): boolean {
    const res = db.prepare('UPDATE alerts SET acknowledged = 1 WHERE id = ?').run(id);
    return res.changes > 0;
  },

  /** Alerts for a set of districts (used by /sync to fill the mobile inbox). */
  forDistricts(districts: string[]): Alert[] {
    if (districts.length === 0) return [];
    const placeholders = districts.map(() => '?').join(',');
    const rows = db
      .prepare(`SELECT * FROM alerts WHERE district IN (${placeholders}) ORDER BY created_at DESC`)
      .all(...districts) as AlertRow[];
    return rows.map(rowToAlert);
  },
};
