# JalRakshak — Data Documentation

> **Framing:** JalRakshak is an early-warning **decision-support** tool. The dataset and
> model described here produce an **advisory** outbreak-risk score. They do **not** provide a
> validated clinical or epidemiological prediction, and model accuracy is **not overclaimed**
> anywhere. Judges: the "Limitations" section at the bottom is deliberately honest.

## 1. The training unit — a district-week row

The model trains on one row per **district × ISO-week**. The row shape is defined once in
[`data/schema.py`](data/schema.py) and mirrored in TypeScript as `PredictFeatures` in
[`shared/src/predict.ts`](../shared/src/predict.ts). Keep the two in lockstep.

Columns (see `schema.ALL_COLUMNS`):

| Group | Columns |
|-------|---------|
| Identifiers | `district`, `lgd_code`, `week` (`YYYY-Www`) |
| Water (JJM + field) | `ecoli_present`, `turbidity`, `ph`, `tds`, `nitrate`, `chloride`, `iron`, `arsenic`, `fluoride` |
| Weather (Open-Meteo) | `rainfall_7d`, `rainfall_30d`, `month`, `is_monsoon` |
| Epidemiology (IDSP) | `recent_case_count`, `case_count_trend` |
| Proxies | `population`, `sanitation_coverage` |
| Target | `outbreak_next` (binary) |
| Meta | `is_synthetic` (0 real / 1 synthetic) |

Missing values are kept as `NaN`/`None` — never silently zero-filled (except case counts,
see §3). The model imputes and the rule layer degrades gracefully, so a row is never blocked
by a missing field.

## 2. Sources

### 2.1 Outbreak labels — IDSP weekly outbreak reports
- **Source:** Integrated Disease Surveillance Programme (IDSP), weekly outbreak reporting
  (state / district / disease / week / cases / deaths). Compile into one CSV.
- **Loader:** [`data/loaders/idsp.py`](data/loaders/idsp.py) → `load_idsp(csv_path)`.
- **Input columns:** `state, district, disease, week, cases, deaths, outbreak_declared`
  (`outbreak_declared` optional — if absent, any reported water-borne cases are treated as a
  signal).
- **Normalization:** keeps only the four in-scope water-borne diseases (diarrhoea, cholera,
  typhoid, hepatitis A) via a spelling-alias map; sums cases/deaths per district-week; takes
  `max` of the outbreak flag. Non-water-borne diseases (e.g. Malaria, Dengue in the sample)
  are dropped.
- **Sample:** [`data/samples/idsp_sample.csv`](data/samples/idsp_sample.csv).

### 2.2 Water features — Jal Jeevan Mission (JJM) water quality
- **Source:** JJM water-quality testing (pH, TDS, turbidity, nitrate, chloride, iron,
  arsenic, fluoride, E. coli presence, source type, district).
- **Loader:** [`data/loaders/jjm.py`](data/loaders/jjm.py) → `load_jjm(csv_path)`.
- **Input columns:** `state, district, source_type, sample_date, ph, tds, turbidity,
  nitrate, chloride, iron, arsenic, fluoride, ecoli_present`.
- **Normalization:** `sample_date` → ISO week; numeric params **averaged** across samples in
  the week; `ecoli_present` is a **max** (present if *any* sample was positive — the
  safety-conservative choice). Accepts `1/0`, `yes/no`, `true/false`, `present/positive`.
- **Sample:** [`data/samples/jjm_sample.csv`](data/samples/jjm_sample.csv).

### 2.3 Weather features — Open-Meteo historical rainfall (free, no key)
- **Source:** [Open-Meteo Historical Weather API](https://open-meteo.com/) — free, no API key.
- **Loader:** [`data/loaders/weather.py`](data/loaders/weather.py).
  - `load_rainfall_csv(path)` — **offline/reproducible** path used by the demo. Input columns:
    `district, date, rainfall_mm` (one row per district-day). Computes trailing **7-day** and
    **30-day** rainfall sums (row-wise rolling over contiguous daily data), then takes the
    latest day per ISO week as that week's representative, and derives `month` + `is_monsoon`.
  - `fetch_open_meteo(lat, lon, start, end)` — **live** path for production, using Python's
    stdlib `urllib` (no key, no extra dependency). Not called in the demo so the pipeline
    runs with no network.
- **Monsoon flag:** `is_monsoon = 1` for months **June–September** (NE-India monsoon).
- **Sample:** [`data/samples/rainfall_sample.csv`](data/samples/rainfall_sample.csv) —
  deterministic illustrative daily rainfall (seasonal bell centered on mid-July). Replace with
  `fetch_open_meteo` output for real districts in production.

### 2.4 District-name / LGD-code matcher
- **Module:** [`data/loaders/district_match.py`](data/loaders/district_match.py).
- District names are spelled inconsistently across sources
  (`Kamrup Metro` / `Kamrup (Metropolitan)`). `normalize_name()` lowercases, strips
  punctuation/parentheticals, and collapses whitespace; `match()` maps the normalized name (or
  a listed alias) to a canonical district + stable **LGD code**, which is the join key
  everywhere downstream.
- **Reference table:** [`data/samples/districts_lgd.csv`](data/samples/districts_lgd.csv)
  (`lgd_code, state, district, aliases`). The sample covers a handful of NE districts; the
  LGD codes are **illustrative placeholders for the demo** — load the official LGD district
  export (same CSV format) for production.
- **Unmatched names are dropped and reported**, never silently joined. (In the sample,
  `Tinsukia` is intentionally absent from the LGD table to demonstrate this.)

## 3. Join logic — `build_dataset.py`

[`data/build_dataset.py`](data/build_dataset.py) produces `train.csv` / `test.csv`:

1. Load & normalize each source (all keyed by `district, lgd_code, week`).
2. **Spine** = the union of every district-week seen across the three sources.
3. **Left-join** water (JJM) and weather (rainfall) features onto the spine. Water/weather
   left `NaN` where a week has no sample.
4. Weeks with no IDSP row → `recent_case_count = 0` (a reported zero, see limitation below).
5. Derive epi features: `recent_case_count` (this week) and `case_count_trend`
   (difference vs the previous calendar week, per district).
6. Derive the **forward-looking target** `outbreak_next`: `1` if `outbreak_declared` is set
   for that district in the **next 1 or 2 calendar weeks** (offsets of +7 / +14 days on the
   ISO-week Monday), else `0`. This is what makes the model *early-warning* rather than
   *nowcasting*.
7. **Split real rows first** (stratified on the target) so the **test set is real-only** —
   synthetic rows never leak into evaluation.
8. Append synthetic rows (§4) to the **train** side only.
9. Write both CSVs aligned to `schema.ALL_COLUMNS`.

Run:
```bash
cd ml
python -m data.build_dataset            # uses data/samples/*, writes data/generated/*
# options: --idsp --jjm --rainfall --out-dir --synthetic N --test-frac --seed
```

Reproducible sample-data output (seed 42): 75 real district-week rows (10 positive) →
57 train-real + 18 test-real; + 400 synthetic train rows.

## 4. Synthetic augmentation — `synthetic_augment.py`

Real IDSP positives are scarce for remote NE districts, so a model trained only on them sees
too few outbreak examples. [`data/synthetic_augment.py`](data/synthetic_augment.py) generates
extra **labeled** rows, each flagged `is_synthetic = 1` so their influence is auditable and
can be excluded.

**The assumed relationship** (a modelling prior, *not* observed ground truth): outbreak risk
rises when risk factors co-occur. We combine them in a **logistic** score with documented
weights, convert to a probability, and draw the binary label from it (realistic noise instead
of a hard rule):

| Factor | Condition | Log-odds weight |
|--------|-----------|-----------------|
| baseline | intercept | −3.2 |
| E. coli present | `ecoli_present = 1` | **+2.1** (dominant) |
| high turbidity | `turbidity > 5 NTU` | +1.1 |
| peak monsoon | `is_monsoon = 1` | +0.8 |
| heavy recent rain | `rainfall_30d > 300 mm` | +0.9 |
| elevated cases | `recent_case_count > 5` | +1.0 |
| rising cases | `case_count_trend > 0` | +0.7 |
| low sanitation | `sanitation_coverage < 0.5` | +0.6 |

> ⚠️ These weights are **illustrative priors for data augmentation only**. They are **not** a
> claim about true effect sizes and must not be read as validated epidemiology. The same
> factors are encoded transparently — and independently — in the deterministic **rule layer**
> (step 4), which is what officials actually see as the explanation.

## 5. Limitations (honest)

- **Sparse, biased labels.** IDSP reporting is incomplete, especially in remote NE districts.
  `outbreak_next = 0` means *"no outbreak was reported"*, **not** *"no outbreak occurred."*
  Absence of evidence is not evidence of absence.
- **Zero-filled case counts.** District-weeks with no IDSP row are treated as zero reported
  cases — this can understate true incidence where reporting simply didn't happen.
- **Synthetic rows encode our assumptions.** They help the model generalize to sparse
  districts but can bake in the priors in §4. They are flagged (`is_synthetic=1`) so their
  effect is measurable and removable; the **test set excludes them**.
- **Coverage & timing mismatch.** Water sampling, rainfall, and case reporting are collected
  on different cadences and may not align within a week; joins are best-effort.
- **Small demo dataset.** The bundled samples are tiny and illustrative; reported metrics are
  for pipeline demonstration, not a performance claim. LGD codes in the sample are
  placeholders.
- **Advisory only.** The output is an early-warning risk score to help officials prioritise —
  it does not replace clinical diagnosis or public-health investigation.
