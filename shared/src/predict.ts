/**
 * Contract between the backend `/predict` proxy and the ML FastAPI service.
 *
 * This is the district-week FEATURE ROW the model consumes. It MUST stay in
 * lockstep with `ml/data/schema.py` (the Python definition of the same row).
 * All fields are optional-friendly: when data is missing the ML service falls
 * back to the deterministic rule layer, so a prediction is always returned.
 */

import type { DistrictRisk } from './risk';

export interface PredictFeatures {
  district: string;
  lgdCode?: string;
  week: string;

  // --- Water quality (from JJM + field reports) ---
  ecoliPresent?: boolean;
  turbidity?: number;
  ph?: number;
  tds?: number;
  nitrate?: number;
  chloride?: number;
  iron?: number;
  arsenic?: number;
  fluoride?: number;

  // --- Weather / season (Open-Meteo + derived) ---
  rainfall7d?: number;
  rainfall30d?: number;
  month?: number;
  isMonsoon?: boolean;

  // --- Epidemiological context ---
  recentCaseCount?: number;
  /** Change in case count vs. previous window (can be negative). */
  caseCountTrend?: number;

  // --- Optional proxies ---
  population?: number;
  sanitationCoverage?: number;
}

/**
 * The ML service returns a normalized DistrictRisk. `isFallback` distinguishes
 * a model score from a rule-layer score.
 */
export type PredictResponse = DistrictRisk;
