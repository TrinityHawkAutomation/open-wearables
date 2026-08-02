# Health Tracker

A self-hosted personal web app that turns your **Apple Health** data into a daily
summary, trends, forecasts, and coaching. It's a thin analytics + goals layer on
top of a running [Open Wearables](../README.md) instance — it never touches raw
HealthKit plumbing; it reads the platform's normalised **External API** and adds
the things the platform doesn't do: targets, projections, and recommendations.

## Features

| Page | What it does |
|------|--------------|
| **Dashboard** | Latest values + 7-day change for weight, steps, energy, sleep, resting HR, HRV. Includes an Apple Health `export.xml` uploader. |
| **Trends** | Rolling 7-day averages and period-over-period change over 7/30/90/180 days. |
| **Forecasts** | 30-day projections from recent actuals (EWMA level + linear-regression trend), with your target overlaid and a confidence rating. |
| **Goals** | Set targets per metric (with an optional "by date"), and log daily **calories/macros** manually. |
| **Coaching** | Gap-to-target analysis — the exact daily/weekly pace to get back on track — written up by Claude (falls back to deterministic text with no API key). |

## How data flows

```
iOS Health app ──(export.xml)──▶ Open Wearables platform ──(External API)──▶ Health Tracker
   (MyFitnessPal etc. already                              reads summaries,
    aggregate into Apple Health)                           timeseries, events
```

Because MyFitnessPal and friends write into Apple Health, exporting from the
Health app captures the aggregated picture. Upload the export from the Dashboard
(it's forwarded to the platform's `/import/apple/xml/direct` endpoint), then the
platform's Celery worker processes it and this app reads the result.

> **Nutrition note:** Open Wearables does not ingest dietary energy (calories in)
> or macros from Apple Health, so those are entered manually on the Goals page.
> Everything else (weight, steps, energy burned, sleep, HR, HRV, …) comes from
> the platform automatically.

## Configuration

Copy `.env.example` to `.env` and fill in:

| Variable | Purpose |
|----------|---------|
| `OPEN_WEARABLES_API_URL` | Base URL of your Open Wearables backend. On Railway use the private URL, e.g. `http://backend.railway.internal:8000`. |
| `OPEN_WEARABLES_API_KEY` | API key from the Open Wearables portal → **Credentials**. Stays server-side. |
| `OPEN_WEARABLES_USER_ID` | UUID of the user whose Apple Health data this app tracks. |
| `DATABASE_URL` | Postgres for this app's own tables (goals + logged calories). Can be the same Postgres as the platform — a dedicated schema is used. |
| `TRACKER_DB_SCHEMA` | Schema name (default `tracker`) so it never collides with platform tables. |
| `DATABASE_SSL` | `true` for managed Postgres that requires TLS (e.g. Neon). Leave unset for Railway's private Postgres. |
| `ANTHROPIC_API_KEY` | Optional. Enables Claude-written coaching. Without it, coaching still works (deterministic text). |
| `COACHING_MODEL` | Optional Claude model override (default `claude-sonnet-5`). |
| `APP_PASSWORD` | Optional single-user password gate. Leave blank to disable (local dev only). |
| `SESSION_SECRET` | Random string used to sign the session cookie. Set this if `APP_PASSWORD` is set. |
| `APP_TIMEZONE` | Your timezone for day boundaries (default `UTC`). |

## Local development

```bash
cd tracker
cp .env.example .env      # point at a running Open Wearables (e.g. docker compose up in ../)
pnpm install
pnpm db:migrate           # creates the tracker schema + tables
pnpm dev                  # http://localhost:3100
```

## Deploy to Railway (same project as Open Wearables)

1. In your Open Wearables Railway project, **New → GitHub Repo**, pick this repo,
   and set the service **Root Directory** to `tracker`.
2. Railway detects the `Dockerfile` (and `railway.json`). No build config needed.
3. Add the environment variables above on the service. For `OPEN_WEARABLES_API_URL`
   use the backend's **private** URL (`http://<backend-service>.railway.internal:8000`);
   for `DATABASE_URL` reference the Postgres plugin (a `tracker` schema is created
   automatically by the migration step).
4. The container runs `pnpm db:migrate` then starts the server; the healthcheck
   hits `/api/health` (which also verifies connectivity to the platform).
5. Add a public domain on this service to reach the app.

## Architecture notes

- **Server-only boundary.** The API key, DB, and Anthropic key are reached only
  through modules that import `server-only`; they can never leak into the client
  bundle. The browser talks to this app's own route handlers, not the platform.
- **Deterministic maths, phrased by an LLM.** All numbers (required pace, gaps,
  projections) are computed in `src/lib/analytics/*`. Claude only rewords the
  pre-computed facts — it is explicitly instructed never to invent figures.
- **Graceful degradation.** Missing weight data, a down platform, or no Anthropic
  key each degrade to an empty series / deterministic text rather than erroring.

## Project layout

```
src/
├── app/                    # pages (dashboard, trends, forecasts, goals, coaching) + API routes
├── components/             # UI + charts (Recharts)
├── lib/
│   ├── ow/                 # Open Wearables API client + types (server-only)
│   ├── db/                 # Drizzle schema, client, repo (server-only)
│   ├── analytics/          # metrics, trends, forecasting, insights (pure functions)
│   ├── coaching.ts         # Claude integration + deterministic fallback
│   ├── auth.ts             # single-user session gate
│   └── config.ts           # env access (server-only)
└── middleware.ts           # auth gate
```
