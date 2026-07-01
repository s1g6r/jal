/**
 * alertService — turns a DistrictRisk into an Alert when it crosses the
 * configured threshold. Plain-language, advisory message. Deduped so a district
 * doesn't spam multiple alerts within the same day.
 *
 * The message text here is a simple built-in template. Step 8 (optional Gemini
 * layer, with mock fallback) can translate / rephrase it, but alerts are always
 * created regardless of whether that layer is available.
 */

import { randomUUID } from 'node:crypto';
import type { Alert, DistrictRisk } from '@jalrakshak/shared';
import { config } from '../config.js';
import { alertRepository } from '../repositories/alertRepository.js';

function buildMessage(risk: DistrictRisk): string {
  const factors = risk.topFactors.slice(0, 3).join('; ');
  const src = risk.isFallback ? ' (rule-based estimate)' : '';
  return (
    `Advisory: ${risk.riskLevel.toUpperCase()} water-borne outbreak risk for ${risk.district} ` +
    `(week ${risk.week}, ~${Math.round(risk.probability * 100)}%${src}). ` +
    `Key factors: ${factors}. ` +
    `Please verify locally and consider water testing / awareness measures. ` +
    `This is decision support, not a confirmed outbreak.`
  );
}

/**
 * Create an alert if the risk warrants one and none exists yet today.
 * Returns the created Alert, or null if no alert was generated.
 */
export function maybeCreateAlert(risk: DistrictRisk): Alert | null {
  const warrants =
    risk.riskLevel === 'high' || risk.probability >= config.alertProbabilityThreshold;
  if (!warrants) return null;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  if (alertRepository.existsRecent(risk.district, startOfDay.toISOString())) {
    return null; // already alerted today
  }

  const alert: Alert = {
    id: randomUUID(),
    district: risk.district,
    lgdCode: risk.lgdCode,
    riskLevel: risk.riskLevel,
    message: buildMessage(risk),
    createdAt: new Date().toISOString(),
    acknowledged: false,
    isFallback: risk.isFallback,
    lang: 'en',
  };
  alertRepository.insert(alert);
  return alert;
}
