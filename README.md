# JalRakshak

**Smart Community Health Monitoring & Early Warning System for water-borne diseases in rural Northeast India.**
Built for Smart India Hackathon problem statement **25001 (MoDoNER)**.

> ⚠️ **Framing:** JalRakshak is an **early-warning DECISION-SUPPORT** tool. It *assists*
> district health officials — it does **not** replace clinical or public-health judgment,
> and it is **not** a guaranteed outbreak predictor. Every risk score is advisory.

Diseases in scope: **diarrhoea, cholera, typhoid, hepatitis A.**

---

## What it does

1. **ASHA workers / volunteers** report patient symptoms + water observations from cheap
   Android phones — **fully offline**, syncing when a connection is available.
2. A **trained ML model** produces a per-district, per-week outbreak **risk score**.
3. A **deterministic rule layer** (transparent thresholds) runs alongside as an explainable
   safety net and **fallback** when the model is unavailable or data is missing.
4. **District officials** see color-coded risk on a dashboard and receive **early alerts**.

## Core architectural rule

- ML **model** → primary risk score.
- **Rule layer** → transparent, explainable cross-check + fallback.
- ML, rules, data collection, and UI live in **clearly separated modules**.

## Monorepo layout

| Path | Deliverable | Stack |
|------|-------------|-------|
| [`shared/`](shared) | Shared TypeScript types (`Case`, `WaterReport`, `DistrictRisk`, `Alert`) | TS |
| [`ml/`](ml) | Trainable ML pipeline + FastAPI prediction service | Python, scikit-learn, FastAPI |
| [`backend/`](backend) | REST API: sync, cases, water, predict-proxy, alerts | Node + Express + SQLite |
| [`mobile/`](mobile) | Offline-first reporting app | Expo + React Native + TS |
| [`dashboard/`](dashboard) | District-officials web dashboard | React + Vite + Tailwind |
| [`docs/`](docs) | README, architecture, data, demo script | Markdown |

## Getting started

> The repo is built in the numbered **build order** below. Each step is self-contained and
> verified to compile/run before the next begins.

```bash
# 1. Shared types (needed by backend, dashboard, mobile)
npm install
npm run build:shared
```

Per-package run instructions live in each package's README and in [`docs/README.md`](docs/README.md).

## Build order

1. ✅ **Monorepo scaffold + `/shared` types + `/docs` skeleton**  ← current
2. `/ml` data pipeline (loaders + synthetic augment + build_dataset) → train/test CSV + DATA.md
3. `/ml` `train.py` → `model.joblib` + `metrics.json` + feature-importance plot
4. `/ml` `serve.py` FastAPI `/predict` with rule-layer fallback
5. `/backend` Express + SQLite + `/predict` proxy + alert generation
6. `/mobile` Expo offline reporting app
7. `/dashboard` risk map + hotspot table + trends + alert log
8. *(optional)* Gemini language layer with mock fallback
9. Fill `DEMO_SCRIPT.md`

## License

MIT. All dependencies are free / open source.
