# mobile/ — Offline-first reporting app (Expo + React Native + TypeScript)

Android-first. `expo-sqlite` is the **source of truth in the field**; the app works
**fully offline** and syncs to the backend when a connection is available.

## Run

```bash
cd mobile
npm install
npm start            # then press 'a' for Android emulator, or scan the QR in Expo Go
```

Set the backend URL in-app under **⚙ Settings**:
- Android emulator → `http://10.0.2.2:8080`
- Physical device (Expo Go) → `http://<your-PC-LAN-IP>:8080`

(Start the backend from `../backend` and the ML service from `../ml` first — see
[docs/README.md](../docs/README.md).)

## What it does

- **Report Case** — symptoms + patient/village/district, saved offline.
- **Report Water** — source type, turbidity, pH, E. coli, notes, saved offline.
- **My Reports** — history with per-record `synced` / `pending` badges.
- **Home** — pending count, one-tap **Sync**, last-sync time; keeps working with no internet.
- **Alerts** — inbox of backend alerts (pulled on sync), acknowledge per alert.
- **Settings** — language switch, district, backend URL; documents the SMS-fallback format.

## Structure

| Path | Role |
|------|------|
| `app/` | expo-router screens: root + `(tabs)` + `settings` |
| `src/db.ts`, `src/repo.ts` | expo-sqlite store + local repositories |
| `src/store.ts` | Zustand global state + sync orchestration |
| `src/sync.ts` | pushes unsynced reports to `POST /sync`, pulls alerts |
| `src/config.ts` | AsyncStorage config (backend URL, reporter id, language) |
| `src/i18n.ts`, `src/locales/` | English (complete) + Assamese/Bengali/Khasi/Hindi placeholders |
| `components/` | `Disclaimer`, `Chips` |

## Notes

- Shared domain types are imported **type-only** from `../shared` (via the `@shared`
  tsconfig path), so Metro never bundles across packages.
- `mobile` is intentionally **not** an npm workspace (React Native tooling dislikes
  dependency hoisting) — it keeps its own `node_modules`.
- Non-English translations are **placeholders** for review by native speakers.
- SMS-fallback reporting is **documented only** (format shown in Settings); no gateway is built.
- Framing everywhere: **advisory early-warning decision support**, not diagnosis.
