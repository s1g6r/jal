/**
 * Backend API client. Base URL from VITE_API_URL (defaults to the local backend).
 * All responses are typed with the shared domain types.
 */

import type { DistrictRisk, Alert, Case, WaterReport, RiskLevel } from '@jalrakshak/shared';

export interface LanguageResult {
  text: string;
  language: string;
  source: 'gemini' | 'mock';
}

const BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8080';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export const api = {
  base: BASE,
  risk: () => get<DistrictRisk[]>('/risk'),
  riskHistory: (district: string) => get<DistrictRisk[]>(`/risk/${encodeURIComponent(district)}`),
  alerts: () => get<Alert[]>('/alerts'),
  cases: (district: string) => get<Case[]>(`/cases?district=${encodeURIComponent(district)}`),
  water: (district: string) => get<WaterReport[]>(`/water?district=${encodeURIComponent(district)}`),

  async ackAlert(id: string): Promise<void> {
    const res = await fetch(`${BASE}/alerts/${id}/ack`, { method: 'POST' });
    if (!res.ok) throw new Error(`ack -> HTTP ${res.status}`);
  },

  /** Trigger a fresh assessment for a district (used by the "Re-assess" button). */
  async assess(district: string): Promise<void> {
    const res = await fetch(`${BASE}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ district }),
    });
    if (!res.ok) throw new Error(`assess -> HTTP ${res.status}`);
  },

  /** Optional Gemini language layer (falls back to a mock server-side). */
  async awareness(district: string, riskLevel: RiskLevel, language: string): Promise<LanguageResult> {
    const res = await fetch(`${BASE}/language/awareness`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ district, riskLevel, language }),
    });
    if (!res.ok) throw new Error(`awareness -> HTTP ${res.status}`);
    return (await res.json()) as LanguageResult;
  },
};
