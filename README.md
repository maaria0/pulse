# Pulse

Pulse is a production-style cross-platform system monitoring and diagnostics platform. It uses a FastAPI backend to collect telemetry through `psutil`, streams live snapshots over WebSockets, and renders a typed Next.js 15 dashboard with charts, process inspection, alerts, and AI diagnostics through a provider abstraction.

## Stack

- Frontend: Next.js 15, TypeScript, TailwindCSS, Recharts, React Query
- Backend: FastAPI, Pydantic, psutil
- Real time: WebSockets at `/ws/system`
- AI: Gemini behind `AiProvider`, with a local fallback when no key is configured

## Folder Structure

```text
pulse/
  backend/
    app/
      api/routes/          FastAPI REST and WebSocket routes
      core/                settings and logging
      domain/              Pydantic domain models
      providers/metrics/   MetricsProvider and PsutilMetricsProvider
      providers/ai/        AiProvider and GeminiAiProvider
      repositories/        in-memory history and alert repositories
      services/            metrics, alerts, and AI orchestration
      dependencies.py      provider/service composition root
      main.py              FastAPI application
  frontend/
    app/                   Next.js app router pages
    components/            layout, cards, charts, small UI primitives
    lib/                   API client, React Query provider, hooks, utilities
    types/                 shared TypeScript telemetry contracts
```

## Setup

Backend:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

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


