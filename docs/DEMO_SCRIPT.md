# JalRakshak — Demo Script (3 minutes)

> **Skeleton.** Filled in fully at **build step 9**, once all packages run end-to-end.
> The flow below is the intended judge narrative; each beat gets exact click-by-click steps.

## One-line pitch

> "JalRakshak gives district health officials an **early warning** of water-borne outbreaks
> by combining field reports, water quality, and rainfall — with a **transparent rule-based
> safety net** so it still works when the model or the network doesn't. It's decision
> support, not a replacement for public-health judgment."

## Intended 3-minute flow (to be detailed in step 9)

1. **Offline field report (mobile).** ASHA worker enters a case + a water observation with the
   phone in airplane mode. Show the offline queue. → _decision support at the edge, no network._
2. **Sync.** Reconnect; records sync to the backend. Show `synced` flip to true.
3. **Prediction — two tracks.** Backend calls the ML service; show a **model** score for a
   district with data, then a **fallback** score (rule layer) for one without — highlight
   `isFallback` and the transparent `topFactors`.
4. **Alert.** A district crosses threshold → alert appears in the dashboard alert log **and**
   the mobile alerts inbox (plain language).
5. **Dashboard.** District risk **map** (color-coded), hotspot table, trend line, drill-down.
6. **Honesty beat.** Point at the disclaimer + limitations: advisory, recall-optimized,
   accuracy not overclaimed.

## Reset / setup checklist (TBD step 9)

- _How to seed demo data, start each service, and reset between runs._
