/**
 * Central config, read from environment (never hard-coded secrets).
 * Loads a local .env if present, using a tiny zero-dependency parser so we don't
 * add a package just to read env vars.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function loadDotEnv(): void {
  const path = resolve(process.cwd(), '.env');
  if (!existsSync(path)) return;
  for (const raw of readFileSync(path, 'utf-8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadDotEnv();

export const config = {
  port: Number(process.env.PORT ?? 8080),
  mlServiceUrl: process.env.ML_SERVICE_URL ?? 'http://127.0.0.1:8001',
  dbPath: process.env.DB_PATH ?? './jalrakshak.sqlite',
  alertProbabilityThreshold: Number(process.env.ALERT_PROBABILITY_THRESHOLD ?? 0.5),

  // Optional Google Gemini layer (multilingual awareness / plain-language text).
  // If GEMINI_API_KEY is unset, the language service uses a deterministic MOCK so
  // everything works with no key. The key lives ONLY here (server-side).
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-1.5-flash',
};
