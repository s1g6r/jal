"""
jjm.py — loader for Jal Jeevan Mission water-quality data.

INPUT (compiled CSV format, one row per water sample):
    state, district, source_type, sample_date, ph, tds, turbidity,
    nitrate, chloride, iron, arsenic, fluoride, ecoli_present
      - sample_date: any parseable date (YYYY-MM-DD preferred)
      - ecoli_present: 0/1 (or yes/no/true/false)

OUTPUT: normalized district-week DataFrame with one row per district-week:
    district, lgd_code, week, ph, tds, turbidity, nitrate, chloride, iron,
    arsenic, fluoride, ecoli_present
Numeric params are averaged across samples in the week; ecoli_present is a max
(present if ANY sample tested positive — the safety-conservative choice).
"""

from __future__ import annotations

import pandas as pd

from .district_match import match
from .weather import to_iso_week  # shared date -> "YYYY-Www" helper

_NUMERIC = ["ph", "tds", "turbidity", "nitrate", "chloride", "iron", "arsenic", "fluoride"]

_TRUEY = {"1", "yes", "y", "true", "t", "present", "positive", "detected"}


def _parse_bool(v) -> int:
    return 1 if str(v).strip().lower() in _TRUEY else 0


def load_jjm(csv_path: str) -> pd.DataFrame:
    """Load + normalize JJM water-quality samples to a district-week frame."""
    df = pd.read_csv(csv_path, dtype=str).fillna("")
    df.columns = [c.strip().lower() for c in df.columns]

    required = {"district", "sample_date"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"JJM CSV missing columns: {sorted(missing)}")

    df["week"] = df["sample_date"].map(to_iso_week)
    df = df[df["week"] != ""].copy()

    for col in _NUMERIC:
        df[col] = pd.to_numeric(df.get(col, ""), errors="coerce")
    df["ecoli_present"] = df.get("ecoli_present", "").map(_parse_bool)

    # Resolve district -> LGD; drop + count unmatched.
    unmatched: set[str] = set()

    def _resolve(name: str):
        m = match(name)
        if m is None:
            unmatched.add(name)
            return pd.Series({"district_canon": None, "lgd_code": None})
        return pd.Series({"district_canon": m["district"], "lgd_code": m["lgd_code"]})

    resolved = df["district"].apply(_resolve)
    df = pd.concat([df, resolved], axis=1)
    df = df[df["lgd_code"].notna()].copy()

    agg = {col: (col, "mean") for col in _NUMERIC}
    agg["ecoli_present"] = ("ecoli_present", "max")

    grouped = (
        df.groupby(["district_canon", "lgd_code", "week"], as_index=False)
        .agg(**agg)
        .rename(columns={"district_canon": "district"})
    )
    grouped.attrs["unmatched"] = sorted(unmatched)
    return grouped
