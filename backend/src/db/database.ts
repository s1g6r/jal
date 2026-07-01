/**
 * SQLite connection + schema (demo persistence).
 *
 * All data access goes through the repositories in src/repositories, which depend
 * only on this Database handle. Swapping SQLite for Postgres in production means
 * reimplementing the repositories against a Postgres client — routes/services are
 * untouched. This file is the ONLY place that knows we're on SQLite.
 */

import Database from 'better-sqlite3';
import { config } from '../config.js';

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/**
 * Create tables if they don't exist. Idempotent — safe to call on every boot.
 * Invoked immediately below so tables exist before any repository module
 * prepares its statements (ES module imports evaluate before app code runs).
 */
export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      patient_age_band TEXT NOT NULL,
      sex TEXT NOT NULL,
      village TEXT NOT NULL,
      district TEXT NOT NULL,
      lgd_code TEXT,
      symptoms TEXT NOT NULL,            -- JSON blob of CaseSymptoms
      suspected_disease TEXT,
      reported_at TEXT NOT NULL,
      reporter_id TEXT NOT NULL,
      synced INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_cases_district ON cases(district);
    CREATE INDEX IF NOT EXISTS idx_cases_reported_at ON cases(reported_at);

    CREATE TABLE IF NOT EXISTS water_reports (
      id TEXT PRIMARY KEY,
      village TEXT NOT NULL,
      district TEXT NOT NULL,
      lgd_code TEXT,
      source_type TEXT NOT NULL,
      turbidity REAL,
      ph REAL,
      ecoli_present INTEGER,             -- 0/1/null
      tds REAL,
      nitrate REAL,
      chloride REAL,
      iron REAL,
      arsenic REAL,
      fluoride REAL,
      observation_notes TEXT,
      reported_at TEXT NOT NULL,
      reporter_id TEXT,
      synced INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_water_district ON water_reports(district);
    CREATE INDEX IF NOT EXISTS idx_water_reported_at ON water_reports(reported_at);

    CREATE TABLE IF NOT EXISTS district_risk (
      district TEXT NOT NULL,
      week TEXT NOT NULL,
      lgd_code TEXT,
      risk_level TEXT NOT NULL,
      probability REAL NOT NULL,
      top_factors TEXT NOT NULL,         -- JSON array of strings
      model_version TEXT NOT NULL,
      is_fallback INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (district, week)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      district TEXT NOT NULL,
      lgd_code TEXT,
      risk_level TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      is_fallback INTEGER,
      lang TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_alerts_district ON alerts(district);
  `);
}

// Run once at import time so tables exist before repositories prepare statements.
initSchema();
