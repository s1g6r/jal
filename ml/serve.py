"""
serve.py — FastAPI prediction microservice for JalRakshak.

POST /predict  -> a normalized DistrictRisk (matches shared/src/risk.ts):
    { district, lgdCode, week, riskLevel, probability, topFactors,
      modelVersion, isFallback }

TWO-TRACK ENGINE:
  - If artifacts/model.joblib is present AND the request carries enough features,
    the trained model produces the probability (isFallback = false). topFactors
    are the top contributing features that are actually present in the request.
  - Otherwise (model missing, or too few features), the deterministic RULE LAYER
    in rules.py produces the score (isFallback = true) with the fired rules as
    topFactors. A prediction is ALWAYS returned.

The probability -> low/medium/high banding is identical on both tracks (mirrors
shared/src/risk.ts), so downstream code never has to special-case the source.

Framing: advisory early-warning DECISION SUPPORT. Not a guaranteed predictor.

Run (from ml/):  uvicorn serve:app --reload --port 8001
"""

from __future__ import annotations

import json
import os
from typing import Optional

import numpy as np
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

import joblib

from data.schema import FEATURE_COLUMNS
from rules import evaluate as evaluate_rules, band, RULES_VERSION

_HERE = os.path.dirname(__file__)
_ARTIFACTS = os.path.join(_HERE, "artifacts")
_MODEL_PATH = os.environ.get("JALRAKSHAK_MODEL", os.path.join(_ARTIFACTS, "model.joblib"))
_METRICS_PATH = os.path.join(_ARTIFACTS, "metrics.json")

# Below this many present features we distrust a model score and use the rules.
MIN_FEATURES_FOR_MODEL = 4

# Map the shared TS camelCase PredictFeatures -> snake_case schema feature names.
_TS_TO_SNAKE = {
    "ecoliPresent": "ecoli_present",
    "turbidity": "turbidity",
    "ph": "ph",
    "tds": "tds",
    "nitrate": "nitrate",
    "chloride": "chloride",
    "iron": "iron",
    "arsenic": "arsenic",
    "fluoride": "fluoride",
    "rainfall7d": "rainfall_7d",
    "rainfall30d": "rainfall_30d",
    "month": "month",
    "isMonsoon": "is_monsoon",
    "recentCaseCount": "recent_case_count",
    "caseCountTrend": "case_count_trend",
    "population": "population",
    "sanitationCoverage": "sanitation_coverage",
}


class PredictRequest(BaseModel):
    """Mirrors PredictFeatures in shared/src/predict.ts (camelCase)."""
    district: str
    week: str
    lgdCode: Optional[str] = None

    ecoliPresent: Optional[bool] = None
    turbidity: Optional[float] = None
    ph: Optional[float] = None
    tds: Optional[float] = None
    nitrate: Optional[float] = None
    chloride: Optional[float] = None
    iron: Optional[float] = None
    arsenic: Optional[float] = None
    fluoride: Optional[float] = None

    rainfall7d: Optional[float] = None
    rainfall30d: Optional[float] = None
    month: Optional[int] = None
    isMonsoon: Optional[bool] = None

    recentCaseCount: Optional[float] = None
    caseCountTrend: Optional[float] = None
    population: Optional[float] = None
    sanitationCoverage: Optional[float] = None


class DistrictRiskResponse(BaseModel):
    district: str
    lgdCode: Optional[str] = None
    week: str
    riskLevel: str = Field(pattern="^(low|medium|high)$")
    probability: float
    topFactors: list[str]
    modelVersion: str
    isFallback: bool


def _load_model():
    if not os.path.exists(_MODEL_PATH):
        return None
    try:
        return joblib.load(_MODEL_PATH)
    except Exception as e:  # corrupt / incompatible artifact -> use rules
        print(f"[serve] could not load model ({e}); rule layer will be used.")
        return None


def _load_importances() -> dict:
    if not os.path.exists(_METRICS_PATH):
        return {}
    try:
        with open(_METRICS_PATH, encoding="utf-8") as f:
            return json.load(f).get("feature_importances", {}) or {}
    except (OSError, json.JSONDecodeError):
        return {}


_MODEL_BUNDLE = _load_model()
_IMPORTANCES = _load_importances()


def _to_feature_dict(req: PredictRequest) -> dict:
    """Build a snake_case feature dict; booleans -> 0/1; missing stays None."""
    data = req.model_dump()
    feats: dict = {}
    for ts_key, snake_key in _TS_TO_SNAKE.items():
        val = data.get(ts_key)
        if isinstance(val, bool):
            val = int(val)
        feats[snake_key] = val
    return feats


def _model_top_factors(feats: dict, k: int = 4) -> list[str]:
    """Top contributing features that are actually present in this request."""
    present = [(f, _IMPORTANCES.get(f, 0.0)) for f in FEATURE_COLUMNS
               if feats.get(f) is not None]
    present.sort(key=lambda kv: kv[1], reverse=True)
    labels = []
    for name, _ in present[:k]:
        val = feats.get(name)
        labels.append(f"{name.replace('_', ' ')} = {val}")
    return labels or ["Model score (feature detail unavailable)"]


def predict_risk(req: PredictRequest) -> DistrictRiskResponse:
    """Pure prediction logic (no HTTP) so it is directly unit-testable."""
    feats = _to_feature_dict(req)
    n_present = sum(1 for f in FEATURE_COLUMNS if feats.get(f) is not None)

    use_model = _MODEL_BUNDLE is not None and n_present >= MIN_FEATURES_FOR_MODEL
    if use_model:
        cols = _MODEL_BUNDLE["feature_columns"]
        row = pd.DataFrame([[feats.get(c) for c in cols]], columns=cols).astype(float)
        proba = float(_MODEL_BUNDLE["model"].predict_proba(row)[0, 1])
        return DistrictRiskResponse(
            district=req.district,
            lgdCode=req.lgdCode,
            week=req.week,
            riskLevel=band(proba),
            probability=round(proba, 3),
            topFactors=_model_top_factors(feats),
            modelVersion=_MODEL_BUNDLE.get("model_version", "model"),
            isFallback=False,
        )

    # Fallback: transparent rule layer.
    result = evaluate_rules(feats)
    return DistrictRiskResponse(
        district=req.district,
        lgdCode=req.lgdCode,
        week=req.week,
        riskLevel=result["riskLevel"],
        probability=result["probability"],
        topFactors=result["topFactors"],
        modelVersion=result["modelVersion"],
        isFallback=True,
    )


app = FastAPI(
    title="JalRakshak prediction service",
    description="Advisory early-warning outbreak risk. Decision support, not a guaranteed predictor.",
    version="0.1.0",
)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "modelLoaded": _MODEL_BUNDLE is not None,
        "modelVersion": (_MODEL_BUNDLE or {}).get("model_version") if _MODEL_BUNDLE else None,
        "fallbackVersion": RULES_VERSION,
        "note": "Advisory decision support; not a guaranteed predictor.",
    }


@app.post("/predict", response_model=DistrictRiskResponse)
def predict(req: PredictRequest) -> DistrictRiskResponse:
    return predict_risk(req)
