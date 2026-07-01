"""
rules.py — the deterministic RULE LAYER (transparent thresholds).

This is the explainable safety net that runs ALONGSIDE the ML model and serves as
the FALLBACK when the model is unavailable or the input is too sparse to trust a
model score. It is intentionally simple, documented, and free of any ML — an
official can read exactly why a district was flagged.

It is a pure function (no web framework, no model) so it is trivially testable and
reusable. serve.py imports `evaluate` from here.

THRESHOLDS (documented; mirror the epidemiological priors in DATA.md §4):
  - E. coli present in the water source ............. dominant faecal-contamination signal
  - turbidity > 10 NTU (very high) / > 5 NTU (high) .. contamination / runoff proxy
  - peak monsoon (Jun-Sep) .......................... seasonal contamination risk
  - rainfall_30d > 300 mm ........................... flooding / source contamination
  - recent_case_count > 10 (high) / > 5 (elevated) .. transmission already underway
  - case_count_trend > 0 ............................ cases rising week-on-week
  - sanitation_coverage < 0.5 ....................... structural vulnerability

Points are summed and mapped to a bounded probability, then banded with the SAME
thresholds the ML path uses (mirrors shared/src/risk.ts RISK_BANDS) so the UI
treats both sources identically. The score is ADVISORY, not a guarantee.
"""

from __future__ import annotations

from typing import Optional

# Mirrors RISK_BANDS in shared/src/risk.ts — keep in sync.
BAND_HIGH = 0.6
BAND_MEDIUM = 0.3

# Divisor mapping summed points -> probability. Tuned so the classic dangerous
# combo (E.coli + high turbidity + monsoon + rising cases) lands in 'high'.
_POINTS_DIVISOR = 9.0
_MAX_PROBABILITY = 0.95

RULES_VERSION = "rules-v1"


def band(probability: float) -> str:
    if probability >= BAND_HIGH:
        return "high"
    if probability >= BAND_MEDIUM:
        return "medium"
    return "low"


def _num(v) -> Optional[float]:
    """Return a float if the value is a usable number, else None (missing)."""
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    # NaN check without importing math for a hot path
    return None if f != f else f


def evaluate(features: dict) -> dict:
    """Evaluate the rule layer on a snake_case feature dict.

    Returns a dict shaped like DistrictRisk (minus identifiers):
      { probability, riskLevel, topFactors, modelVersion, isFallback }
    Degrades gracefully: only the signals actually present contribute.
    """
    scored: list[tuple[float, str]] = []  # (points, human-readable factor)
    signals_present = 0

    ecoli = _num(features.get("ecoli_present"))
    if ecoli is not None:
        signals_present += 1
        if ecoli >= 1:
            scored.append((3.0, "E. coli present in water source"))

    turb = _num(features.get("turbidity"))
    if turb is not None:
        signals_present += 1
        if turb > 10:
            scored.append((2.0, f"Very high turbidity ({turb:g} NTU)"))
        elif turb > 5:
            scored.append((1.0, f"High turbidity ({turb:g} NTU)"))

    is_monsoon = _num(features.get("is_monsoon"))
    if is_monsoon is not None:
        signals_present += 1
        if is_monsoon >= 1:
            scored.append((1.0, "Peak monsoon season"))

    rain30 = _num(features.get("rainfall_30d"))
    if rain30 is not None:
        signals_present += 1
        if rain30 > 300:
            scored.append((1.0, f"Heavy recent rainfall ({rain30:g} mm/30d)"))

    cases = _num(features.get("recent_case_count"))
    if cases is not None:
        signals_present += 1
        if cases > 10:
            scored.append((2.0, f"High recent case count ({cases:g})"))
        elif cases > 5:
            scored.append((1.0, f"Elevated recent case count ({cases:g})"))

    trend = _num(features.get("case_count_trend"))
    if trend is not None:
        signals_present += 1
        if trend > 0:
            scored.append((1.0, "Cases rising week-on-week"))

    sanitation = _num(features.get("sanitation_coverage"))
    if sanitation is not None:
        signals_present += 1
        if sanitation < 0.5:
            scored.append((1.0, f"Low sanitation coverage ({sanitation:.0%})"))

    if signals_present == 0:
        return {
            "probability": 0.0,
            "riskLevel": "low",
            "topFactors": ["Insufficient data for rule assessment"],
            "modelVersion": RULES_VERSION,
            "isFallback": True,
        }

    points = sum(p for p, _ in scored)
    probability = min(_MAX_PROBABILITY, points / _POINTS_DIVISOR)
    scored.sort(key=lambda x: x[0], reverse=True)
    top_factors = [text for _, text in scored] or ["No elevated risk factors detected"]

    return {
        "probability": round(probability, 3),
        "riskLevel": band(probability),
        "topFactors": top_factors[:5],
        "modelVersion": RULES_VERSION,
        "isFallback": True,
    }


if __name__ == "__main__":
    import json

    demo = {
        "ecoli_present": 1, "turbidity": 12, "is_monsoon": 1,
        "rainfall_30d": 420, "recent_case_count": 14, "case_count_trend": 3,
        "sanitation_coverage": 0.4,
    }
    print("Dangerous combo ->", json.dumps(evaluate(demo), indent=2))
    print("Empty input     ->", json.dumps(evaluate({}), indent=2))
