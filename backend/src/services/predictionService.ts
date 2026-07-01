/**
 * predictionService — assembles a district-week feature row from stored field
 * data, calls the ML /predict service, and (if that service is unreachable)
 * falls back to the backend-local rule layer. Persists the resulting risk and
 * triggers alert generation.
 *
 * This is the backend's `/predict` proxy brain: routes stay thin.
 */

import type { DistrictRisk, PredictFeatures } from '@jalrakshak/shared';
import { config } from '../config.js';
import { caseRepository } from '../repositories/caseRepository.js';
import { waterRepository } from '../repositories/waterRepository.js';
import { riskRepository } from '../repositories/riskRepository.js';
import { evaluateRules } from './ruleLayer.js';
import { isoWeek, monthOf, isMonsoonMonth } from '../util/isoWeek.js';

const CASE_WINDOW_DAYS = 14;

/** Build a PredictFeatures row for a district from the latest stored data. */
export function buildFeatures(district: string, week?: string): PredictFeatures {
  const now = new Date();
  const water = waterRepository.latestForDistrict(district);

  // Recent + previous 14-day case windows for count + trend.
  const msDay = 86400000;
  const winStart = new Date(now.getTime() - CASE_WINDOW_DAYS * msDay).toISOString();
  const prevStart = new Date(now.getTime() - 2 * CASE_WINDOW_DAYS * msDay).toISOString();
  const recent = caseRepository.countInWindow(district, winStart, now.toISOString());
  const previous = caseRepository.countInWindow(district, prevStart, winStart);

  const month = monthOf(now);

  return {
    district,
    lgdCode: water?.lgdCode,
    week: week ?? isoWeek(now),
    ecoliPresent: water?.ecoliPresent,
    turbidity: water?.turbidity,
    ph: water?.ph,
    tds: water?.tds,
    nitrate: water?.nitrate,
    chloride: water?.chloride,
    iron: water?.iron,
    arsenic: water?.arsenic,
    fluoride: water?.fluoride,
    // Rainfall is not collected in the field app; left undefined so the model
    // imputes and the rule layer simply skips it. (Wire Open-Meteo here in prod.)
    rainfall7d: undefined,
    rainfall30d: undefined,
    month,
    isMonsoon: isMonsoonMonth(month),
    recentCaseCount: recent,
    caseCountTrend: recent - previous,
  };
}

/** Call the ML service; on any failure fall back to the local rule layer. */
export async function predictFromFeatures(features: PredictFeatures): Promise<DistrictRisk> {
  try {
    const res = await fetch(`${config.mlServiceUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(features),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`ML service returned ${res.status}`);
    return (await res.json()) as DistrictRisk;
  } catch (err) {
    console.warn(
      `[prediction] ML service unreachable (${(err as Error).message}); using local rule layer.`
    );
    return evaluateRules(features);
  }
}

/**
 * Full assessment for a district: build features -> predict -> persist risk.
 * Returns the DistrictRisk. Alert generation is invoked by the caller so it can
 * stay decoupled from persistence.
 */
export async function assessDistrict(district: string, week?: string): Promise<DistrictRisk> {
  const features = buildFeatures(district, week);
  const risk = await predictFromFeatures(features);
  riskRepository.upsert(risk);
  return risk;
}
