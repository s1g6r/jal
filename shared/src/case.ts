/**
 * Patient / case report submitted by an ASHA worker or community volunteer.
 *
 * Captured in the field on a cheap Android phone, often OFFLINE. Stored in the
 * device's SQLite queue with `synced = false` until it reaches the backend.
 *
 * NOTE: `suspectedDisease` is an optional field observation, NOT a diagnosis.
 * JalRakshak is decision support and does not perform clinical diagnosis.
 */

/** Coarse age bands — avoids collecting precise ages / PII in the field. */
export type PatientAgeBand =
  | 'under5'
  | '5-17'
  | '18-45'
  | '46-60'
  | 'over60'
  | 'unknown';

export type PatientSex = 'male' | 'female' | 'other' | 'unknown';

/**
 * Symptom checklist. Kept flat and boolean-friendly so it renders as simple
 * toggles in the barebones mobile UI. Extend here (and only here) if new
 * symptoms are needed so mobile + backend + dashboard stay in sync.
 */
export interface CaseSymptoms {
  diarrhea: boolean;
  vomiting: boolean;
  fever: boolean;
  jaundice: boolean;
  /** Sunken eyes, low urine output, lethargy, skin-pinch — reported as a group. */
  dehydrationSigns: boolean;
  abdominalPain?: boolean;
  bloodInStool?: boolean;
}

/** Water-borne diseases in scope for this system. */
export type SuspectedDisease =
  | 'diarrhoea'
  | 'cholera'
  | 'typhoid'
  | 'hepatitisA'
  | 'unknown';

export interface Case {
  /** Client-generated UUID; the same id survives sync (used for dedupe). */
  id: string;
  patientAgeBand: PatientAgeBand;
  sex: PatientSex;
  village: string;
  district: string;
  /** Optional LGD (Local Government Directory) code for reliable district joins. */
  lgdCode?: string;
  symptoms: CaseSymptoms;
  /** Field observation only — never treated as a confirmed diagnosis. */
  suspectedDisease?: SuspectedDisease;
  /** ISO 8601 timestamp of when the case was reported in the field. */
  reportedAt: string;
  reporterId: string;
  /** false while queued offline on the device; true once accepted by backend. */
  synced: boolean;
}
