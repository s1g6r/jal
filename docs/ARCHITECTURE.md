# JalRakshak — Architecture

> **Framing:** early-warning **decision support**, not a guaranteed predictor. Every risk
> score is advisory and assists — never replaces — clinical and public-health judgment.

## Design principles

1. **Two-track risk engine.** A trained **ML model** produces the primary risk score. A
   deterministic **rule layer** (transparent thresholds) runs alongside as an explainable
   cross-check and as the **fallback** when the model is unavailable or data is missing.
2. **Offline-first field capture.** The mobile app's SQLite store is the source of truth in
   the field; sync is best-effort and idempotent.
3. **Clear module separation.** Data collection, ML, rules, and UI are independent modules
   that communicate only through the shared types in [`shared/`](../shared).
4. **No secrets in the app bundle.** Keys (e.g. optional Gemini) live only behind the
   backend / a serverless proxy.

## Module map

```
shared/       TS types: Case, WaterReport, DistrictRisk, Alert, Sync*, Predict*
  │           (imported by mobile, dashboard, backend — single source of truth)
  ▼
mobile/  ──sync──►  backend/  ──/predict──►  ml/serve.py (FastAPI)
(Expo)             (Express+SQLite)              │
  ▲                    │                          ├─ model.joblib  → RandomForest score
  └──alerts inbox──────┤                          └─ (missing/low-data) → RULE LAYER
                       ▼
                  dashboard/ (React + Vite + Leaflet + Recharts)

ml/ (offline training):
  data/loaders (IDSP · JJM · Open-Meteo) → synthetic_augment → build_dataset → train.py
```

## Two-track risk engine (detail)

```
                         PredictFeatures (district-week row)
                                     │
              ┌──────────────────────┴───────────────────────┐
              ▼                                               ▼
   ┌────────────────────┐                        ┌────────────────────────┐
   │  ML MODEL          │   model available &     │  RULE LAYER            │
   │  RandomForest /    │   enough data?          │  transparent thresholds│
   │  GradientBoosting  │──────── yes ───────►    │  (E.coli + turbidity + │
   │  → probability     │                         │   monsoon + rising     │
   └────────────────────┘                         │   cases → high, ...)   │
              │                                    └───────────┬────────────┘
              │              no / missing model / missing data │
              └───────────────────────────────────────────────┘
                                     │
                                     ▼
                    DistrictRisk { riskLevel, probability,
                                   topFactors, modelVersion, isFallback }
```

- The rule layer is **always** evaluable (it degrades gracefully with missing fields) and is
  **always** shown to officials as the explanation, even when the model score is used.
- `isFallback` is surfaced in every UI so officials know when they are seeing the rule-based
  estimate rather than the model.

## Data flow

1. ASHA worker enters **cases** + **water observations** offline → device SQLite (`synced=false`).
2. On connectivity, mobile pushes a `SyncPayload` → backend `POST /sync` (idempotent by id).
3. Backend assembles a district-week `PredictFeatures` row and calls `POST /predict`.
4. ML service returns a `DistrictRisk` (model or fallback).
5. Backend's alert logic: `probability`/`riskLevel` over threshold → create `Alert`.
6. **Dashboard** reads risk + hotspots + trends + alerts; **mobile** pulls alerts into its inbox.

## Alert generation

- A district crossing the configured risk threshold produces an `Alert`.
- Alert text is plain-language and advisory. The optional Gemini layer may translate/rephrase
  it, but alerts are created and stored whether or not that layer is available.

## Persistence

- **Demo:** SQLite everywhere (device + backend).
- **Production note:** the backend uses a repository layer so SQLite can be swapped for
  Postgres without touching business logic.

_(Diagrams above are ASCII for portability; a rendered version can be added later.)_
