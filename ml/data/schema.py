"""
schema.py — the unified district-week feature row for JalRakshak.

This is the SINGLE source of truth (Python side) for what one training/prediction
row looks like. It mirrors `PredictFeatures` in shared/src/predict.ts — keep the
two in lockstep. If you add a feature, add it in BOTH places.

Framing: these features feed an early-warning DECISION-SUPPORT model. The output
is an advisory risk score, not a validated clinical/epidemiological prediction.
"""

from __future__ import annotations

from dataclasses import dataclass, asdict, field
from typing import Optional


# --- Identifier columns (not fed to the model as features) ---
ID_COLUMNS = ["district", "lgd_code", "week"]

# --- Water-quality features (JJM + field reports) ---
WATER_FEATURES = [
    "ecoli_present",   # 0/1 — strongest single faecal-contamination signal
    "turbidity",       # NTU
    "ph",              # ~6.5-8.5 safe
    "tds",             # mg/L
    "nitrate",         # mg/L
    "chloride",        # mg/L
    "iron",            # mg/L
    "arsenic",         # mg/L
    "fluoride",        # mg/L
]

# --- Weather / season features (Open-Meteo + derived) ---
WEATHER_FEATURES = [
    "rainfall_7d",     # mm, trailing 7 days
    "rainfall_30d",    # mm, trailing 30 days
    "month",           # 1-12
    "is_monsoon",      # 0/1 — Jun-Sep in NE India
]

# --- Epidemiological context features (IDSP-derived) ---
EPI_FEATURES = [
    "recent_case_count",  # water-borne cases reported this week
    "case_count_trend",   # change vs previous week (can be negative)
]

# --- Optional proxy features (may be missing / imputed) ---
PROXY_FEATURES = [
    "population",
    "sanitation_coverage",  # 0-1 fraction of households with safe sanitation
]

# The ordered feature vector the model consumes.
FEATURE_COLUMNS = WATER_FEATURES + WEATHER_FEATURES + EPI_FEATURES + PROXY_FEATURES

# Binary training target: does a water-borne outbreak occur in this district in
# the NEXT 1-2 weeks? (Computed by build_dataset via a forward-looking window.)
TARGET_COLUMN = "outbreak_next"

# Bookkeeping columns kept in the dataset but not used as features.
META_COLUMNS = ["is_synthetic"]

# Full column order for the emitted train/test CSVs.
ALL_COLUMNS = ID_COLUMNS + FEATURE_COLUMNS + [TARGET_COLUMN] + META_COLUMNS


@dataclass
class FeatureRow:
    """One district-week row. Optional fields default to None (missing data);
    the ML service / rule layer degrade gracefully when features are absent."""

    # identifiers
    district: str
    week: str
    lgd_code: Optional[str] = None

    # water
    ecoli_present: Optional[int] = None
    turbidity: Optional[float] = None
    ph: Optional[float] = None
    tds: Optional[float] = None
    nitrate: Optional[float] = None
    chloride: Optional[float] = None
    iron: Optional[float] = None
    arsenic: Optional[float] = None
    fluoride: Optional[float] = None

    # weather
    rainfall_7d: Optional[float] = None
    rainfall_30d: Optional[float] = None
    month: Optional[int] = None
    is_monsoon: Optional[int] = None

    # epi
    recent_case_count: Optional[float] = None
    case_count_trend: Optional[float] = None

    # proxies
    population: Optional[float] = None
    sanitation_coverage: Optional[float] = None

    # target + meta
    outbreak_next: Optional[int] = None
    is_synthetic: int = 0

    def to_dict(self) -> dict:
        return asdict(self)


def empty_row_dict(district: str, week: str, lgd_code: Optional[str] = None) -> dict:
    """Return a full row dict with all feature columns present (None) so that
    concatenating rows from different sources always yields aligned columns."""
    return FeatureRow(district=district, week=week, lgd_code=lgd_code).to_dict()
