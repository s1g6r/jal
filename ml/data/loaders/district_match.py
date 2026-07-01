"""
district_match.py — normalize district names across sources to LGD codes.

IDSP, JJM, and rainfall files spell district names inconsistently
("Kamrup Metro", "Kamrup (Metropolitan)", "kamrup metropolitan"). Joining on
raw names silently drops rows. We normalize each name and map it to a stable
LGD (Local Government Directory) code via a small reference table
(samples/districts_lgd.csv), which is the join key everywhere downstream.

The reference table here covers a handful of NE districts for the demo. For
production, load the full official LGD district export from the same CSV format.
"""

from __future__ import annotations

import os
import re
import csv
from functools import lru_cache
from typing import Optional

_SAMPLES_DIR = os.path.join(os.path.dirname(__file__), "..", "samples")
_DEFAULT_LGD_CSV = os.path.join(_SAMPLES_DIR, "districts_lgd.csv")


def normalize_name(name: str) -> str:
    """Lowercase, strip punctuation/parentheticals, collapse whitespace.

    "Kamrup (Metropolitan)" -> "kamrup metropolitan"
    "West Jaintia Hills"    -> "west jaintia hills"
    """
    if name is None:
        return ""
    s = name.strip().lower()
    s = s.replace("(", " ").replace(")", " ")
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


@lru_cache(maxsize=1)
def _load_lookup(lgd_csv: str = _DEFAULT_LGD_CSV) -> dict:
    """Build {normalized_name_or_alias -> (canonical_district, lgd_code, state)}.

    The CSV columns: lgd_code, state, district, aliases (semicolon-separated).
    """
    lookup: dict = {}
    with open(lgd_csv, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            code = str(row["lgd_code"]).strip()
            canonical = row["district"].strip()
            state = row.get("state", "").strip()
            keys = [canonical] + [
                a for a in (row.get("aliases", "") or "").split(";") if a.strip()
            ]
            for k in keys:
                lookup[normalize_name(k)] = (canonical, code, state)
    return lookup


def match(name: str, lgd_csv: str = _DEFAULT_LGD_CSV) -> Optional[dict]:
    """Return {'district','lgd_code','state'} for a raw name, or None if unknown.

    Unknown names are returned as None so the caller can log/skip them instead of
    silently joining garbage. build_dataset counts and reports unmatched names.
    """
    lookup = _load_lookup(lgd_csv)
    hit = lookup.get(normalize_name(name))
    if hit is None:
        return None
    canonical, code, state = hit
    return {"district": canonical, "lgd_code": code, "state": state}
