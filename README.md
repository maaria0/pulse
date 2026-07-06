# Pulse

Pulse is a production-style cross-platform system monitoring and diagnostics platform. A FastAPI backend collects telemetry through `psutil`, streams live snapshots over WebSockets, and serves a lightweight vanilla JS dashboard with charts, process inspection, configurable alerts, historical tracking, and AI-assisted diagnostics.

## Stack

- Frontend: plain HTML/CSS/JS (`frontend/index.html`, `frontend/static/`) served directly by FastAPI — no build step, no framework
- Backend: FastAPI, Pydantic, psutil, optional PostgreSQL tables with in-memory fallback
- Real time: WebSockets at `/ws/system`
- AI: Gemini behind `AiProvider`, with a deterministic local fallback when no key is configured

## Folder Structure

```text
pulse/
  backend/
    app/
      api/routes/          FastAPI REST and WebSocket routes
      core/                settings and logging
      domain/               Pydantic domain models
      providers/metrics/   MetricsProvider and PsutilMetricsProvider
      providers/ai/        AiProvider and GeminiAiProvider
      repositories/        PostgreSQL-backed metric history with in-memory fallback
      services/            metrics, alerts, and AI orchestration
      dependencies.py      provider/service composition root
      main.py              FastAPI application, also serves the frontend
    db/schema.sql          Postgres schema (auto-applied on connect too)
  frontend/
    index.html             page shell, nav, layout
    static/app.js           all view rendering, state, and API/WebSocket calls
    static/styles.css       styling
```

## Setup

Backend (first time):

macOS/Linux:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Windows PowerShell:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

On later runs, skip `pip install` and `cp .env.example .env` — the second one especially, since re-running it overwrites any real `GEMINI_API_KEY` you've since added with the placeholder. Just re-run `uvicorn app.main:app --reload --port 8000` from the `backend` directory (with the venv activated).

PostgreSQL is optional for local demos. If it is available, Pulse creates and uses `metric_history`, `alerts`, and `alert_thresholds`; if not, the backend falls back to in-memory storage.

Frontend:

Nothing to build or install. Open `http://localhost:8000` once the backend above is running — FastAPI serves `frontend/index.html` and `frontend/static/*` directly.

## AI diagnostics

Set `GEMINI_API_KEY` in `backend/.env` (get one at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) and restart the backend. Without a key, or if the Gemini call fails, Pulse returns a deterministic local diagnostic instead — trend-aware (compares oldest vs. newest retained sample) rather than just restating the current snapshot.

The default model is `gemini-2.5-flash-lite`. Avoid `gemini-1.5-flash` and other older models — they've been retired and return a 404. Avoid the plain `gemini-2.5-flash`/`-pro` non-lite models too unless you raise the output token budget — their extended "thinking" step can consume most of the token budget before writing the visible answer.

From the AI Insights page you can:
- **Analyze system** — a structured report (summary, likely causes, recommendations, risk level) grounded in the current metrics plus a trailing history window.
- **Ask a question** — a free-text box for specific questions ("why is memory so high compared to CPU?"), answered in plain text grounded in the same telemetry.

## Architecture

The backend is organized around clean architecture boundaries. API routes depend on services, services depend on provider interfaces and repositories, and concrete integrations are composed in `app/dependencies.py`.

`MetricsProvider` defines:

- `get_system_info()`
- `get_system_metrics()`
- `get_processes()`
- `get_network_stats()`
- `get_disk_stats()`

`PsutilMetricsProvider` is the current implementation. A future WMI, Prometheus, remote-agent, or mock provider can implement the same interface without changing route handlers.

The AI layer follows the same idea. `AiDiagnosticsService` depends on `AiProvider`; `GeminiAiProvider` is only one implementation.

## Showcase Notes

- Cross-platform host monitoring through `psutil` on macOS, Linux, and Windows.
- FastAPI serves both the dashboard and telemetry API, so the demo starts from one backend runtime.
- Historical metrics persist to PostgreSQL when configured, with automatic in-memory fallback for reliable demos.
- The current app monitors the host where the backend runs. A fleet-monitoring version would add lightweight agents that push metrics to a central API.
