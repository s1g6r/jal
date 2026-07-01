"""
weather.py — rainfall features from the free, no-key Open-Meteo historical API,
with an offline CSV path used for the reproducible demo.

Two entry points:
  1. load_rainfall_csv(path)  — offline/reproducible. INPUT CSV: district, date,
     rainfall_mm (one row per district-day). This is the demo default.
  2. fetch_open_meteo(lat, lon, start, end) — live fetch (stdlib urllib, no key,
     no extra dependency). Documented for production; not called in the demo so
     the pipeline runs with no network.

Both produce a normalized district-week frame:
    district, lgd_code, week, rainfall_7d, rainfall_30d, month, is_monsoon
rainfall_7d / rainfall_30d are trailing sums (mm) as of each ISO week's last day.

NE-India monsoon is taken as June-September (months 6-9).
"""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from datetime import date, datetime

import pandas as pd

from .district_match import match

MONSOON_MONTHS = {6, 7, 8, 9}
OPEN_METEO_URL = "https://archive-api.open-meteo.com/v1/archive"


def to_iso_week(d) -> str:
    """Convert a date/date-string to an ISO week label 'YYYY-Www'. '' if unparseable."""
    if d is None or (isinstance(d, float)):
        return ""
    if isinstance(d, (datetime, date)):
        dt = d
    else:
        try:
            dt = datetime.fromisoformat(str(d).strip()[:10])
        except (ValueError, TypeError):
            try:
                dt = pd.to_datetime(d, errors="coerce")
                if pd.isna(dt):
                    return ""
                dt = dt.to_pydatetime()
            except (ValueError, TypeError):
                return ""
    iso = dt.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"


def _iso_week_last_month(week_label: str) -> int:
    """Month (1-12) of the Sunday that ends the given ISO week."""
    year, wk = week_label.split("-W")
    d = date.fromisocalendar(int(year), int(wk), 7)  # ISO day 7 = Sunday
    return d.month


def _weekly_from_daily(daily: pd.DataFrame) -> pd.DataFrame:
    """daily: columns district, lgd_code, date(datetime), rainfall_mm.
    Returns district-week rainfall_7d / rainfall_30d / month / is_monsoon."""
    daily = daily.sort_values(["district", "date"]).copy()
    daily["rainfall_7d"] = (
        daily.groupby("district")["rainfall_mm"]
        .transform(lambda s: s.rolling(7, min_periods=1).sum())
    )
    daily["rainfall_30d"] = (
        daily.groupby("district")["rainfall_mm"]
        .transform(lambda s: s.rolling(30, min_periods=1).sum())
    )
    daily["week"] = daily["date"].map(to_iso_week)

    # Representative row per district-week = the latest day in that week.
    idx = daily.groupby(["district", "lgd_code", "week"])["date"].idxmax()
    weekly = daily.loc[idx, ["district", "lgd_code", "week", "rainfall_7d", "rainfall_30d"]].copy()
    weekly["month"] = weekly["week"].map(_iso_week_last_month)
    weekly["is_monsoon"] = weekly["month"].isin(MONSOON_MONTHS).astype(int)
    return weekly.reset_index(drop=True)


def load_rainfall_csv(csv_path: str) -> pd.DataFrame:
    """Offline path: normalize a district-day rainfall CSV to district-week features."""
    df = pd.read_csv(csv_path, dtype=str).fillna("")
    df.columns = [c.strip().lower() for c in df.columns]

    required = {"district", "date", "rainfall_mm"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Rainfall CSV missing columns: {sorted(missing)}")

    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df[df["date"].notna()].copy()
    df["rainfall_mm"] = pd.to_numeric(df["rainfall_mm"], errors="coerce").fillna(0.0)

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
    # Replace raw district name with the canonical one.
    df = df.drop(columns=["district"]).rename(columns={"district_canon": "district"})

    daily = df[["district", "lgd_code", "date", "rainfall_mm"]]
    weekly = _weekly_from_daily(daily)
    weekly.attrs["unmatched"] = sorted(unmatched)
    return weekly


def fetch_open_meteo(lat: float, lon: float, start: str, end: str) -> pd.DataFrame:
    """Live fetch of daily precipitation from Open-Meteo (free, no key).

    Returns a DataFrame with columns date, rainfall_mm. Documented for production
    use; the demo pipeline uses load_rainfall_csv so it runs fully offline.

    start/end: 'YYYY-MM-DD'.
    """
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": start,
        "end_date": end,
        "daily": "precipitation_sum",
        "timezone": "auto",
    }
    url = f"{OPEN_METEO_URL}?{urllib.parse.urlencode(params)}"
    with urllib.request.urlopen(url, timeout=30) as resp:  # noqa: S310 (trusted host)
        payload = json.loads(resp.read().decode("utf-8"))
    daily = payload.get("daily", {})
    return pd.DataFrame(
        {
            "date": pd.to_datetime(daily.get("time", [])),
            "rainfall_mm": pd.to_numeric(daily.get("precipitation_sum", []), errors="coerce"),
        }
    )
