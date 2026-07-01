# JalRakshak — Run Instructions

> Early-warning **decision-support** system for water-borne diseases (SIH 25001, MoDoNER).
> This document is the operator's guide: how to install and run each package. It is
> filled in incrementally as each build step lands.

## Prerequisites

- **Node.js** ≥ 18 and npm (for `shared`, `backend`, `dashboard`, `mobile`)
- **Python** ≥ 3.10 (for `ml`)
- **Android device or emulator** with Expo Go (for `mobile`)
- No paid services or API keys are required. The optional Gemini layer has a mock
  fallback so the system runs fully without a key.

## 0. Shared types (build first)

Everything TypeScript depends on `@jalrakshak/shared`.

```bash
npm install
npm run build:shared
```

## 1. ML pipeline  *(step 2–4 — instructions added when built)*

```
cd ml
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# python data/build_dataset.py   → train/test CSV
# python train.py                → model.joblib + metrics.json + feature-importance plot
# uvicorn serve:app --reload      → FastAPI /predict (rule-layer fallback if no model)
```

## 2. Backend  *(step 5)*

_TBD._

## 3. Dashboard  *(step 7)*

_TBD._

## 4. Mobile  *(step 6)*

_TBD._

## Related docs

- [ARCHITECTURE.md](ARCHITECTURE.md) — module diagram + data flow
- [DATA.md](DATA.md) — data sources, join logic, synthetic assumptions, limitations
- [DEMO_SCRIPT.md](DEMO_SCRIPT.md) — 3-minute click-by-click judge demo
