"""
build_dataset.py — join IDSP + JJM + rainfall into district-week train/test CSVs.

PIPELINE
  1. Load & normalize each source (loaders return district-week frames keyed by
     district, lgd_code, week).
  2. Build a weekly spine (all district-weeks seen across sources).
  3. Left-join water (JJM) and weather (rainfall) features onto the spine.
  4. Derive epi features: recent_case_count (this week) and case_count_trend
     (vs the previous calendar week).
  5. Derive the forward-looking TARGET `outbreak_next`: 1 if an outbreak is
     declared in this district in the NEXT 1 or 2 calendar weeks.
  6. Append clearly-flagged SYNTHETIC rows (train side only).
  7. Stratified split -> train.csv / test.csv aligned to schema.ALL_COLUMNS.

Run (from ml/):  python -m data.build_dataset
Outputs:         data/generated/train.csv, data/generated/test.csv

HONEST NOTES (expanded in DATA.md):
  - The label derives from sparse IDSP reporting; a 0 means "no outbreak reported",
    not "no outbreak occurred".
  - Synthetic rows encode ASSUMED relationships and are flagged is_synthetic=1.
"""

from __future__ import annotations

import argparse
import os
from datetime import date, timedelta

import numpy as np
import pandas as pd

from .schema import ALL_COLUMNS, FEATURE_COLUMNS, TARGET_COLUMN
from .loaders.idsp import load_idsp
from .loaders.jjm import load_jjm
from .loaders.weather import load_rainfall_csv
from .synthetic_augment import generate as generate_synthetic

_HERE = os.path.dirname(__file__)
_SAMPLES = os.path.join(_HERE, "samples")
_GENERATED = os.path.join(_HERE, "generated")


def _week_start(week_label: str) -> date | None:
    """'YYYY-Www' -> the Monday date that begins that ISO week."""
    try:
        year, wk = week_label.split("-W")
        return date.fromisocalendar(int(year), int(wk), 1)
    except (ValueError, AttributeError):
        return None


def _build_real(idsp_csv: str, jjm_csv: str, rainfall_csv: str) -> pd.DataFrame:
    idsp = load_idsp(idsp_csv)
    jjm = load_jjm(jjm_csv)
    weather = load_rainfall_csv(rainfall_csv)

    for name, frame in [("IDSP", idsp), ("JJM", jjm), ("rainfall", weather)]:
        unmatched = frame.attrs.get("unmatched", [])
        if unmatched:
            print(f"  [{name}] unmatched district names (dropped): {unmatched}")

    # Spine = every district-week appearing in any source.
    keys = ["district", "lgd_code", "week"]
    spine = pd.concat([idsp[keys], jjm[keys], weather[keys]], ignore_index=True)
    spine = spine.drop_duplicates().reset_index(drop=True)

    df = spine.merge(idsp, on=keys, how="left").merge(jjm, on=keys, how="left") \
        .merge(weather, on=keys, how="left")

    # Weeks with no IDSP row -> zero reported cases.
    df["waterborne_cases"] = df["waterborne_cases"].fillna(0.0)
    df["waterborne_deaths"] = df["waterborne_deaths"].fillna(0.0)
    df["outbreak_declared"] = df["outbreak_declared"].fillna(0).astype(int)

    df["week_start"] = df["week"].map(_week_start)
    df = df[df["week_start"].notna()].copy()
    df = df.sort_values(["district", "week_start"]).reset_index(drop=True)

    # Epi features.
    df["recent_case_count"] = df["waterborne_cases"]
    df["case_count_trend"] = (
        df.groupby("district")["recent_case_count"].diff().fillna(0.0)
    )

    # Forward-looking target: outbreak declared in +1 or +2 weeks (per district).
    outbreak_by_key = {
        (row.district, row.week_start): int(row.outbreak_declared)
        for row in df.itertuples()
    }

    def _target(row) -> int:
        for offset in (7, 14):
            future = row.week_start + timedelta(days=offset)
            if outbreak_by_key.get((row.district, future), 0) == 1:
                return 1
        return 0

    df[TARGET_COLUMN] = df.apply(_target, axis=1)
    df["is_synthetic"] = 0
    return df.reindex(columns=ALL_COLUMNS)


def _stratified_split(df: pd.DataFrame, test_frac: float, seed: int):
    """Stratify on the target so both splits contain positives (small data)."""
    rng = np.random.default_rng(seed)
    test_parts = []
    for _, grp in df.groupby(TARGET_COLUMN):
        n_test = max(1, int(round(len(grp) * test_frac))) if len(grp) > 1 else 0
        idx = rng.permutation(grp.index.to_numpy())
        test_parts.append(grp.loc[idx[:n_test]])
    test = pd.concat(test_parts).sort_index() if test_parts else df.iloc[0:0]
    train = df.drop(test.index)
    return train.reset_index(drop=True), test.reset_index(drop=True)


def build(
    idsp_csv: str,
    jjm_csv: str,
    rainfall_csv: str,
    out_dir: str,
    n_synthetic: int,
    test_frac: float,
    seed: int,
) -> None:
    os.makedirs(out_dir, exist_ok=True)

    print("Loading + joining real sources...")
    real = _build_real(idsp_csv, jjm_csv, rainfall_csv)
    print(f"  real district-week rows: {len(real)} "
          f"(positives={int(real[TARGET_COLUMN].sum())})")

    # Split REAL rows first so the test set is real-only (honest evaluation).
    train_real, test = _stratified_split(real, test_frac, seed)

    print(f"Generating {n_synthetic} synthetic rows (train only)...")
    synth = generate_synthetic(n_rows=n_synthetic, seed=seed)
    train = pd.concat([train_real, synth], ignore_index=True).reindex(columns=ALL_COLUMNS)

    train_path = os.path.join(out_dir, "train.csv")
    test_path = os.path.join(out_dir, "test.csv")
    train.to_csv(train_path, index=False)
    test.to_csv(test_path, index=False)

    print("\nDataset built:")
    print(f"  train: {len(train)} rows "
          f"({int(train['is_synthetic'].sum())} synthetic, "
          f"positives={int(train[TARGET_COLUMN].sum())}) -> {train_path}")
    print(f"  test:  {len(test)} rows (real only, "
          f"positives={int(test[TARGET_COLUMN].sum())}) -> {test_path}")
    print(f"  feature columns ({len(FEATURE_COLUMNS)}): {FEATURE_COLUMNS}")
    print("\nReminder: labels come from sparse IDSP reporting; synthetic rows encode "
          "ASSUMED relationships (is_synthetic=1). Do not overclaim accuracy.")


def main() -> None:
    p = argparse.ArgumentParser(description="Build JalRakshak district-week dataset.")
    p.add_argument("--idsp", default=os.path.join(_SAMPLES, "idsp_sample.csv"))
    p.add_argument("--jjm", default=os.path.join(_SAMPLES, "jjm_sample.csv"))
    p.add_argument("--rainfall", default=os.path.join(_SAMPLES, "rainfall_sample.csv"))
    p.add_argument("--out-dir", default=_GENERATED)
    p.add_argument("--synthetic", type=int, default=400,
                   help="number of synthetic rows to add to train (0 to disable)")
    p.add_argument("--test-frac", type=float, default=0.25)
    p.add_argument("--seed", type=int, default=42)
    args = p.parse_args()

    build(
        idsp_csv=args.idsp,
        jjm_csv=args.jjm,
        rainfall_csv=args.rainfall,
        out_dir=args.out_dir,
        n_synthetic=args.synthetic,
        test_frac=args.test_frac,
        seed=args.seed,
    )


if __name__ == "__main__":
    main()
