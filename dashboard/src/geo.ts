import type { RiskLevel } from '@jalrakshak/shared';

/**
 * Approximate district centroids (lat, lon) for the demo NE districts, used to
 * place map markers. Illustrative coordinates for the prototype — replace with an
 * official district boundary/centroid dataset for production.
 */
export const DISTRICT_CENTROIDS: Record<string, [number, number]> = {
  'Kamrup Metropolitan': [26.1445, 91.7362],
  Cachar: [24.8333, 92.7789],
  Dhubri: [26.0207, 89.9847],
  'East Khasi Hills': [25.5788, 91.8933],
  'West Jaintia Hills': [25.4446, 92.2],
};

/** Center of the map view (roughly central Assam/Meghalaya). */
export const MAP_CENTER: [number, number] = [25.8, 91.8];

export const RISK_HEX: Record<RiskLevel, string> = {
  low: '#2e7d32',
  medium: '#b26a00',
  high: '#c62828',
};

export function riskColor(level: RiskLevel): string {
  return RISK_HEX[level];
}
