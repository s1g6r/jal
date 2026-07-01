/**
 * Re-export the shared domain types as TYPE-ONLY so the mobile bundle never has a
 * runtime dependency on the shared package (Metro doesn't bundle across packages).
 * Any runtime helper we need (banding, uuid) is reimplemented locally in util.ts.
 */

export type {
  Case,
  CaseSymptoms,
  PatientAgeBand,
  PatientSex,
  SuspectedDisease,
  WaterReport,
  WaterSourceType,
  DistrictRisk,
  RiskLevel,
  Alert,
  SyncPayload,
  SyncResponse,
} from '@shared';
