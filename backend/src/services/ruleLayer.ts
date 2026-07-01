/**
 * ruleLayer.ts — backend-side mirror of ml/rules.py.
 *
 * Used ONLY when the ML prediction service is unreachable (network down), so the
 * system still returns a sensible, transparent risk end-to-end. The ML service
 * has its own rule fallback for the "model missing" case; this covers the
 * "service missing" case. Thresholds are kept identical to ml/rules.py.
 *
 * Banding reuses the shared helper so mobile, dashboard, backend, and ML all
 * agree on where low/medium/high boundaries fall.
 */

import type { DistrictRisk, PredictFeatures } from '@jalrakshak/shared';
import { bandProbability } from '@jalrakshak/shared';

const POINTS_DIVISOR = 9.0;
const MAX_PROBABILITY = 0.95;
export const LOCAL_RULES_VERSION = 'rules-v1-local';

export function evaluateRules(f: PredictFeatures): DistrictRisk {
  const scored: Array<[number, string]> = [];
  let signalsPresent = 0;

  const has = (v: unknown): boolean => v !== undefined && v !== null;

  if (has(f.ecoliPresent)) {
    signalsPresent++;
    if (f.ecoliPresent) scored.push([3.0, 'E. coli present in water source']);
  }
  if (has(f.turbidity)) {
    signalsPresent++;
    const t = f.turbidity as number;
    if (t > 10) scored.push([2.0, `Very high turbidity (${t} NTU)`]);
    else if (t > 5) scored.push([1.0, `High turbidity (${t} NTU)`]);
  }
  if (has(f.isMonsoon)) {
    signalsPresent++;
    if (f.isMonsoon) scored.push([1.0, 'Peak monsoon season']);
  }
  if (has(f.rainfall30d)) {
    signalsPresent++;
    if ((f.rainfall30d as number) > 300)
      scored.push([1.0, `Heavy recent rainfall (${f.rainfall30d} mm/30d)`]);
  }
  if (has(f.recentCaseCount)) {
    signalsPresent++;
    const c = f.recentCaseCount as number;
    if (c > 10) scored.push([2.0, `High recent case count (${c})`]);
    else if (c > 5) scored.push([1.0, `Elevated recent case count (${c})`]);
  }
  if (has(f.caseCountTrend)) {
    signalsPresent++;
    if ((f.caseCountTrend as number) > 0) scored.push([1.0, 'Cases rising week-on-week']);
  }
  if (has(f.sanitationCoverage)) {
    signalsPresent++;
    if ((f.sanitationCoverage as number) < 0.5)
      scored.push([1.0, `Low sanitation coverage (${Math.round((f.sanitationCoverage as number) * 100)}%)`]);
  }

  if (signalsPresent === 0) {
    return {
      district: f.district,
      lgdCode: f.lgdCode,
      week: f.week,
      riskLevel: 'low',
      probability: 0,
      topFactors: ['Insufficient data for rule assessment'],
      modelVersion: LOCAL_RULES_VERSION,
      isFallback: true,
    };
  }

  const points = scored.reduce((sum, [p]) => sum + p, 0);
  const probability = Math.min(MAX_PROBABILITY, points / POINTS_DIVISOR);
  scored.sort((a, b) => b[0] - a[0]);
  const topFactors = scored.length
    ? scored.slice(0, 5).map(([, text]) => text)
    : ['No elevated risk factors detected'];

  return {
    district: f.district,
    lgdCode: f.lgdCode,
    week: f.week,
    riskLevel: bandProbability(probability),
    probability: Math.round(probability * 1000) / 1000,
    topFactors,
    modelVersion: LOCAL_RULES_VERSION,
    isFallback: true,
  };
}
