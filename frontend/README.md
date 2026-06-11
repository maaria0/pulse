# Pulse Frontend

Next.js 15 dashboard for Pulse.

## Run

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

The dashboard uses `NEXT_PUBLIC_WS_URL` for live telemetry and `NEXT_PUBLIC_API_BASE_URL` for REST actions such as AI analysis.

