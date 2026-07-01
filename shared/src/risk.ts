/**
 * District-week outbreak risk — the single normalized output consumed by the
 * dashboard, alert generation, and mobile alerts inbox.
 *
 * A `DistrictRisk` may be produced by EITHER track of the two-track engine:
 *   - the trained ML model  → `isFallback = false`
 *   - the deterministic rule layer (model unavailable / data missing)
 *                            → `isFallback = true`
 * Consumers must not care which produced it, EXCEPT that `isFallback` is always
 * surfaced in the UI so officials know when they are seeing the transparent
 * rule-based estimate rather than the model.
 */

export type RiskLevel = 'low' | 'medium' | 'high';

export interface DistrictRisk {
  district: string;
  /** Optional LGD code carried through for reliable joins. */
  lgdCode?: string;
  /** ISO week identifier, e.g. "2026-W27". */
  week: string;
  riskLevel: RiskLevel;
  /** Calibrated outbreak probability in [0, 1]. Advisory, not a guarantee. */
  probability: number;
  /**
   * Human-readable drivers behind this score, most important first
   * (e.g. "E. coli present", "High turbidity (18 NTU)", "Peak monsoon").
   * For the rule layer these are the fired rules; for the model these are
   * the top contributing features.
   */
  topFactors: string[];
  /** e.g. "rf-2026.07.01" or "rules-v1". Lets the UI label the source. */
  modelVersion: string;
  /** true when this score came from the rule-layer fallback, not the model. */
  isFallback: boolean;
}

/**
 * Maps a probability to a risk band. Kept here (not in the model) so mobile,
 * dashboard, and backend band scores identically. Thresholds are tuned for
 * RECALL — we would rather flag medium/high early than miss an outbreak.
 */
export const RISK_BANDS = {
  /** probability >= this → 'high' */
  high: 0.6,
  /** probability >= this → 'medium' */
  medium: 0.3,
} as const;

export function bandProbability(probability: number): RiskLevel {
  if (probability >= RISK_BANDS.high) return 'high';
  if (probability >= RISK_BANDS.medium) return 'medium';
  return 'low';
}
