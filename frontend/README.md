# Pulse Frontend

Plain HTML/CSS/JS dashboard for Pulse — no framework, no build step. `index.html` is the page shell and nav; `static/app.js` owns all state, view rendering, and API/WebSocket calls; `static/styles.css` is the styling.

## Run

The dashboard has no dev server of its own — it's served directly by the FastAPI backend via `StaticFiles`. From this directory, `npm run dev` is just a convenience wrapper that starts that backend:

```bash
npm run dev
```

Open `http://localhost:8000`.

The dashboard connects to `ws://localhost:8000/ws/system` for live telemetry and `http://localhost:8000/api` for REST actions (alert thresholds, AI diagnostics).

## Editing

Since there's no build step, changes to `static/app.js` or `static/styles.css` take effect on refresh. If the browser still shows old content after an edit, bump the cache-busting query string in `index.html` (`?v=dashboard-refresh-N`) — the browser caches these files aggressively by URL.
