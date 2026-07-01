"""
synthetic_augment.py — generate extra LABELED district-week rows from documented
epidemiological relationships, to cover sparse NE districts.

WHY: real IDSP outbreak labels are scarce for remote NE districts, so a model
trained only on them sees very few positive examples. We augment with synthetic
rows whose labels follow transparent, documented assumptions. Every synthetic row
is flagged `is_synthetic = 1` so its influence is auditable and can be excluded.

THE ASSUMED RELATIONSHIP (also documented in DATA.md):
A water-borne outbreak becomes more likely when several risk factors co-occur:
  - E. coli present in the water source        (strongest single signal)
  - high turbidity                             (proxy for contamination/runoff)
  - peak monsoon + heavy recent rainfall       (contamination + flooding)
  - rising and elevated recent case counts     (transmission already underway)
  - low sanitation coverage                    (structural vulnerability)
We combine these in a LOGISTIC score with documented weights, turn it into a
probability, and draw the binary label from that probability (adds realistic
noise rather than a hard rule). This is a MODELLING ASSUMPTION, not observed
ground truth — see the limitations section of DATA.md.

IMPORTANT: these weights are illustrative priors for data augmentation. They are
NOT a claim about true effect sizes and MUST NOT be read as validated epidemiology.
"""

from __future__ import annotations

import math

import numpy as np
import pandas as pd

from .schema import ALL_COLUMNS

# Documented logistic weights (log-odds contributions). Intercept sets a low
# baseline outbreak rate; positive weights raise risk when the factor is present.
WEIGHTS = {
    "intercept": -3.2,
    "ecoli_present": 2.1,        # dominant driver
    "turbidity_hi": 1.1,         # turbidity > 5 NTU
    "monsoon": 0.8,              # is_monsoon
    "rain_hi": 0.9,              # rainfall_30d > 300 mm
    "cases_hi": 1.0,             # recent_case_count > 5
    "cases_rising": 0.7,         # case_count_trend > 0
    "sanitation_low": 0.6,       # sanitation_coverage < 0.5
}


def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


def _row_probability(r: dict) -> float:
    """Documented logistic combination of risk factors -> outbreak probability."""
    z = WEIGHTS["intercept"]
    z += WEIGHTS["ecoli_present"] * (1 if r["ecoli_present"] else 0)
    z += WEIGHTS["turbidity_hi"] * (1 if r["turbidity"] > 5 else 0)
    z += WEIGHTS["monsoon"] * (1 if r["is_monsoon"] else 0)
    z += WEIGHTS["rain_hi"] * (1 if r["rainfall_30d"] > 300 else 0)
    z += WEIGHTS["cases_hi"] * (1 if r["recent_case_count"] > 5 else 0)
    z += WEIGHTS["cases_rising"] * (1 if r["case_count_trend"] > 0 else 0)
    z += WEIGHTS["sanitation_low"] * (1 if r["sanitation_coverage"] < 0.5 else 0)
    return _sigmoid(z)


def generate(
    n_rows: int = 400,
    districts: list[str] | None = None,
    seed: int = 42,
) -> pd.DataFrame:
    """Return a DataFrame of `n_rows` synthetic district-week rows aligned to
    schema.ALL_COLUMNS, each with is_synthetic=1 and a label drawn from the
    documented relationship above."""
    rng = np.random.default_rng(seed)
    districts = districts or [
        "Kamrup Metropolitan",
        "Cachar",
        "Dhubri",
        "East Khasi Hills",
        "West Jaintia Hills",
    ]

    rows = []
    for i in range(n_rows):
        month = int(rng.integers(1, 13))
        is_monsoon = 1 if month in (6, 7, 8, 9) else 0
        # Rainfall correlates with monsoon.
        base_rain = 400 if is_monsoon else 60
        rainfall_30d = float(max(0, rng.normal(base_rain, 120)))
        rainfall_7d = float(max(0, min(rainfall_30d, rng.normal(base_rain / 4, 40))))

        ecoli = int(rng.random() < (0.35 if is_monsoon else 0.15))
        turbidity = float(max(0, rng.normal(8 if ecoli else 3, 4)))
        recent_cases = float(max(0, rng.poisson(6 if is_monsoon else 2)))
        trend = float(rng.normal(1.0 if is_monsoon else -0.2, 2.0))
        sanitation = float(np.clip(rng.normal(0.55, 0.2), 0.05, 0.98))

        r = {
            "district": districts[i % len(districts)],
            "lgd_code": None,
            "week": f"SYN-{i:04d}",
            "ecoli_present": ecoli,
            "turbidity": round(turbidity, 1),
            "ph": round(float(np.clip(rng.normal(7.0, 0.6), 5.0, 9.5)), 2),
            "tds": round(float(max(0, rng.normal(300, 150))), 1),
            "nitrate": round(float(max(0, rng.normal(10, 8))), 2),
            "chloride": round(float(max(0, rng.normal(40, 30))), 1),
            "iron": round(float(max(0, rng.normal(0.4, 0.5))), 3),
            "arsenic": round(float(max(0, rng.normal(0.01, 0.02))), 4),
            "fluoride": round(float(max(0, rng.normal(0.7, 0.5))), 2),
            "rainfall_7d": round(rainfall_7d, 1),
            "rainfall_30d": round(rainfall_30d, 1),
            "month": month,
            "is_monsoon": is_monsoon,
            "recent_case_count": recent_cases,
            "case_count_trend": round(trend, 2),
            "population": float(rng.integers(20_000, 900_000)),
            "sanitation_coverage": round(sanitation, 2),
            "is_synthetic": 1,
        }
        prob = _row_probability(r)
        r["outbreak_next"] = int(rng.random() < prob)
        rows.append(r)

    df = pd.DataFrame(rows)
    return df.reindex(columns=ALL_COLUMNS)


if __name__ == "__main__":
    out = generate()
    pos = int(out["outbreak_next"].sum())
    print(f"Generated {len(out)} synthetic rows; positives={pos} "
          f"({pos / len(out):.1%}). All flagged is_synthetic=1.")
