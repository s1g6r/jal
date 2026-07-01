# dashboard/ — District-officials web app (React + Vite + TypeScript + Tailwind)

Reads from the backend and shows advisory outbreak risk. Every view surfaces the
`isFallback` flag and the "decision support, not a guaranteed predictor" framing.

## Run

```bash
# from repo root: build shared types once, then start the dashboard
npm run build:shared
npm run dev -w @jalrakshak/dashboard      # http://localhost:5173
```

Point it at a non-default backend with an env var:

```bash
VITE_API_URL=http://127.0.0.1:8080 npm run dev -w @jalrakshak/dashboard
```

Start the backend (`../backend`) and ML service (`../ml`) first, and optionally
`npm run seed -w`... in backend for demo data.

## Features

- **District risk map** — react-leaflet + OpenStreetMap tiles (free); one color-coded circle
  per assessed district, radius scales with probability. Click a marker to drill down.
- **Hotspot table** — districts ranked by risk, with a `model` / `rule fallback` source tag
  and top factors.
- **Alert log** — chronological, with per-alert acknowledge.
- **Drill-down drawer** — current risk + factors, a **Recharts** probability trend (with
  medium/high band reference lines), recent cases, latest water report, and a "Re-assess now"
  button that calls `POST /predict`.
- Auto-refreshes every 15s.

## Structure

| Path | Role |
|------|------|
| `src/api.ts` | typed backend client (`VITE_API_URL`) |
| `src/geo.ts` | district centroids + risk colors |
| `src/components/` | `RiskMap`, `HotspotTable`, `TrendChart`, `AlertLog`, `DistrictDrawer`, `RiskBadge` |
| `src/App.tsx` | layout + polling |

District centroids in `geo.ts` are illustrative for the demo — swap in an official district
boundary/centroid dataset for production.
