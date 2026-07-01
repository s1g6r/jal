# backend/ — REST API (Node + Express + TypeScript)

Built in step 5.

Endpoints: `/sync`, `/cases`, `/water`, `/predict` (proxies the ML service), `/alerts`.
SQLite via a repository layer (Postgres noted for production). Alert-generation logic:
threshold on risk → create `Alert`. **No secrets in the app bundle** — keys live here / in a
serverless proxy. Types come from [`@jalrakshak/shared`](../shared).
