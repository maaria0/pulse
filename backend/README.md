# Pulse Backend

FastAPI service for cross-platform system monitoring.

## Run

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set `GEMINI_API_KEY` in `.env` to enable Gemini diagnostics. Without it, Pulse returns a deterministic local diagnostic fallback.

## API

- `GET /api/system/info`
- `GET /api/system/metrics`
- `GET /api/system/processes`
- `GET /api/system/history`
- `GET /api/alerts/active`
- `GET /api/alerts/history`
- `GET /api/alerts/thresholds`
- `PATCH /api/alerts/thresholds`
- `POST /api/ai/analyze`
- `WS /ws/system`
