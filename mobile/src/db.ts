/**
 * expo-sqlite offline store — the SOURCE OF TRUTH in the field.
 *
 * Reports are written here first (synced = 0) and survive app restarts with no
 * network. Sync later pushes unsynced rows to the backend and flips synced = 1.
 * Alerts pulled from the backend are cached here so the inbox works offline too.
 */

import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('jalrakshak.db');

export function initDb(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY NOT NULL,
      patientAgeBand TEXT NOT NULL,
      sex TEXT NOT NULL,
      village TEXT NOT NULL,
      district TEXT NOT NULL,
      symptoms TEXT NOT NULL,        -- JSON
      suspectedDisease TEXT,
      reportedAt TEXT NOT NULL,
      reporterId TEXT NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS water_reports (
      id TEXT PRIMARY KEY NOT NULL,
      village TEXT NOT NULL,
      district TEXT NOT NULL,
      sourceType TEXT NOT NULL,
      turbidity REAL,
      ph REAL,
      ecoliPresent INTEGER,          -- 0/1/null
      tds REAL,
      observationNotes TEXT,
      reportedAt TEXT NOT NULL,
      reporterId TEXT,
      synced INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY NOT NULL,
      district TEXT NOT NULL,
      riskLevel TEXT NOT NULL,
      message TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      acknowledged INTEGER NOT NULL DEFAULT 0
    );
  `);
}
