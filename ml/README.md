# ml/ — Trainable ML pipeline + prediction service

Python. Built in steps 2–4.

- `data/` — `schema.py`, source loaders (IDSP, JJM, Open-Meteo), `district_match.py`,
  `synthetic_augment.py`, `build_dataset.py`
- `train.py` — RandomForest / GradientBoosting → `model.joblib` + `metrics.json` + feature-importance plot
- `serve.py` — FastAPI `/predict`; **rule-layer fallback** when `model.joblib` is missing
- `requirements.txt`, Colab-friendly notebook, [`DATA.md`](DATA.md)

Optimized for **recall** (missing a real outbreak is worse than a false alarm). Outputs a
calibrated confidence. Model accuracy is not overclaimed.
