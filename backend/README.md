# Pulse Backend

FastAPI service for cross-platform system monitoring.

## Database

Pulse stores historical metrics in PostgreSQL when it is available. If Postgres is not running or `DATABASE_URL` cannot be reached, the backend automatically falls back to a bounded in-memory queue so local demos still work.

Optional PostgreSQL setup:

macOS/Linux:

```bash
createdb pulse
export DATABASE_URL=postgresql://localhost/pulse
psql "$DATABASE_URL" -f db/schema.sql
```

Windows PowerShell:

```powershell
createdb pulse
$env:DATABASE_URL = "postgresql://localhost/pulse"
psql $env:DATABASE_URL -f db/schema.sql
```

The schema creates `metric_history`, `alerts`, and `alert_thresholds`. The backend also runs this schema automatically when it connects successfully, so the `psql` command is useful when you want to create or inspect the tables before starting the app.

In fallback mode, metric history, alert history, and threshold changes are kept in memory and reset when the backend restarts.

## Run

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set `GEMINI_API_KEY` in `.env` to enable Gemini diagnostics (get one at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)). Without it, or if the Gemini call fails, Pulse returns a deterministic local diagnostic fallback instead.

Only run `cp .env.example .env` once, the first time you set this up — running it again later overwrites a real `GEMINI_API_KEY` you've already saved with the placeholder. On later runs, just re-run the `uvicorn` command below.

The default `GEMINI_MODEL` is `gemini-2.5-flash-lite`. Don't use `gemini-1.5-flash` — it's retired and returns a 404. The plain (non-lite) `gemini-2.5-flash`/`-pro` models also work but spend a large, variable chunk of their output token budget on an internal "thinking" step before writing the visible answer, which can truncate the JSON response — `-lite` avoids this and is faster.

## API

- `GET /api/system/info`
- `GET /api/system/metrics`
- `GET /api/system/processes`
- `GET /api/system/history`
- `GET /api/alerts/active`
- `GET /api/alerts/history`
- `GET /api/alerts/thresholds`
- `PATCH /api/alerts/thresholds`
- `POST /api/ai/analyze` — structured diagnostic report (summary, likely causes, recommendations, risk level) from current metrics + a trailing history window
- `POST /api/ai/ask` — free-text question answered in plain text, grounded in the same telemetry
- `WS /ws/system`
