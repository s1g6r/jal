"""
idsp.py — loader for IDSP weekly outbreak reports.

INPUT (compiled CSV format, one row per district/disease/week):
    state, district, disease, week, cases, deaths, outbreak_declared
      - week: ISO week string "YYYY-Www" (e.g. "2024-W27")
      - outbreak_declared: 0/1 (optional; if absent we DERIVE a label, see below)

OUTPUT: normalized district-week DataFrame with:
    district, lgd_code, week, waterborne_cases, waterborne_deaths, outbreak_declared

We keep ONLY the four water-borne diseases in scope and sum their cases per
district-week. `outbreak_declared` is the ground-truth-ish signal used later to
build the forward-looking training target.

HONEST NOTE: IDSP reporting is sparse and biased, especially in remote NE
districts. A missing/zero row is NOT proof no outbreak occurred — see DATA.md.
"""

from __future__ import annotations

import pandas as pd

from .district_match import match

# Map many spellings/variants to our four in-scope diseases.
WATERBORNE_ALIASES = {
    "diarrhoea": "diarrhoea",
    "diarrhea": "diarrhoea",
    "acute diarrheal disease": "diarrhoea",
    "acute diarrhoeal disease": "diarrhoea",
    "add": "diarrhoea",
    "cholera": "cholera",
    "typhoid": "typhoid",
    "enteric fever": "typhoid",
    "hepatitis a": "hepatitisA",
    "hepatitis-a": "hepatitisA",
    "viral hepatitis a": "hepatitisA",
    "acute hepatitis a": "hepatitisA",
}


def _canon_disease(name: str) -> str | None:
    if not isinstance(name, str):
        return None
    return WATERBORNE_ALIASES.get(name.strip().lower())


def load_idsp(csv_path: str) -> pd.DataFrame:
    """Load + normalize IDSP outbreak reports to a district-week frame.

    Returns columns: district, lgd_code, week, waterborne_cases,
    waterborne_deaths, outbreak_declared. Unmatched district names are dropped
    and counted in the returned frame's `.attrs['unmatched']`.
    """
    df = pd.read_csv(csv_path, dtype=str).fillna("")
    df.columns = [c.strip().lower() for c in df.columns]

    required = {"district", "disease", "week", "cases"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"IDSP CSV missing columns: {sorted(missing)}")

    df["disease_canon"] = df["disease"].map(_canon_disease)
    df = df[df["disease_canon"].notna()].copy()  # water-borne only

    df["cases"] = pd.to_numeric(df["cases"], errors="coerce").fillna(0)
    df["deaths"] = pd.to_numeric(df.get("deaths", 0), errors="coerce").fillna(0)
    if "outbreak_declared" in df.columns:
        df["outbreak_declared"] = pd.to_numeric(
            df["outbreak_declared"], errors="coerce"
        ).fillna(0).astype(int)
    else:
        # No explicit flag: treat any reported water-borne cases as a signal.
        df["outbreak_declared"] = (df["cases"] > 0).astype(int)

    # Resolve district -> LGD code; drop + count unmatched.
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

    grouped = (
        df.groupby(["district_canon", "lgd_code", "week"], as_index=False)
        .agg(
            waterborne_cases=("cases", "sum"),
            waterborne_deaths=("deaths", "sum"),
            outbreak_declared=("outbreak_declared", "max"),
        )
        .rename(columns={"district_canon": "district"})
    )
    grouped.attrs["unmatched"] = sorted(unmatched)
    return grouped
