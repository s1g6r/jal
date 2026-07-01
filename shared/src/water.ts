/**
 * Water-source observation submitted from the field.
 *
 * Field reports are intentionally lightweight: an ASHA worker may only observe
 * turbidity by eye and whether a source "smells/looks contaminated". Lab-grade
 * parameters (pH, TDS, E. coli) are optional and, when present, typically come
 * from Jal Jeevan Mission testing. All numeric fields are optional so a report
 * is never blocked by missing equipment.
 */

export type WaterSourceType =
  | 'well'
  | 'borewell'
  | 'handpump'
  | 'piped'
  | 'spring'
  | 'river'
  | 'pond'
  | 'tank'
  | 'other'
  | 'unknown';

export interface WaterReport {
  /** Client-generated UUID; survives sync (used for dedupe). */
  id: string;
  village: string;
  district: string;
  /** Optional LGD code for reliable district joins. */
  lgdCode?: string;
  sourceType: WaterSourceType;

  /** Nephelometric Turbidity Units (NTU). Often estimated visually in the field. */
  turbidity?: number;
  /** pH, typically 6.5–8.5 for safe water. */
  ph?: number;
  /** E. coli presence — the strongest single field signal of faecal contamination. */
  ecoliPresent?: boolean;
  /** Total Dissolved Solids (mg/L). */
  tds?: number;
  /** Additional lab / JJM parameters, all optional. */
  nitrate?: number;
  chloride?: number;
  iron?: number;
  arsenic?: number;
  fluoride?: number;

  /** Free-text field notes (e.g. "water smells", "cattle upstream"). */
  observationNotes?: string;
  /** ISO 8601 timestamp of when the observation was reported. */
  reportedAt: string;
  reporterId?: string;
  /** false while queued offline; true once accepted by backend. */
  synced: boolean;
}
