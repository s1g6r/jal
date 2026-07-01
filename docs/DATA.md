# JalRakshak — Data

The authoritative data documentation lives with the pipeline code at
**[`ml/DATA.md`](../ml/DATA.md)**. It covers:

- the district-week feature-row schema,
- every source (IDSP labels, JJM water quality, Open-Meteo rainfall) and its loader,
- the LGD district-name matcher,
- the join logic in `build_dataset.py`,
- the synthetic-augmentation assumptions and their documented weights, and
- an honest **limitations** section.

This pointer exists so the top-level `/docs` set stays complete; edit the source of truth in
[`ml/DATA.md`](../ml/DATA.md).
