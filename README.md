# PredictiveOps

Frontend-only industrial operations portal built with React + Vite. All machine telemetry, alerts, repair tickets, spare parts stock, orders, and activity events are simulated in-browser using a shared Zustand store persisted to `localStorage`.

A fresh demo starts with two assignable alerts per supervisor and randomized fault counts from 1 to 14, except for M7, M8, M14, and M17, which start at 17 faults and need replacement. The **Machine Fault** column counts fault incidents, not repair attempts. **Not Fixed** jobs can be selected for re-dispatch; **New** opens replacement details for machines at or above the 15-fault threshold, which cannot be assigned for repair. As repairs are completed, the simulation raises new alerts after a short delay. The Admin overview shows live machine states, with healthy machines labeled **Running**.

## Run Steps

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (see `.env.example`):
   - `VITE_WEBHOOK_URL` — Login webhook endpoint URL
   - `VITE_WEBHOOK_KEY` — API key sent in the `x-api-key` header on login
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Environment Variables (`.env`)

Copy `.env.example` to `.env` and fill in your key:

```env
VITE_WEBHOOK_URL=https://api.agents.snsihub.ai/webhook-test/57abc69b-2f79-422c-b923-1572bd05b9be
# paste your key here
VITE_WEBHOOK_KEY=
```

Only `src/api/loginWebhook.js` reads these variables and makes a single `POST` request upon login. No other page makes any network call. If the webhook is unreachable, login still succeeds and displays an amber banner for 5 seconds.

## Demo Logins

| Role | Username | Password | Security Key |
| --- | --- | --- | --- |
| Technician | `Nihaan` | `Nihaan@123987` | — |
| Technician | `Vignesh` | `Vignesh@123987` | — |
| Technician | `Ashok` | `Ashok@123987` | — |
| Technician | `Mukesh` | `Mukesh@123987` | — |
| Technician | `Sivan` | `Sivan@123987` | — |
| Technician | `Lokesh` | `Lokesh@123987` | — |
| Technician | `Dinesh` | `Dinesh@123987` | — |
| Technician | `Aravind` | `Aravind@123987` | — |
| Supervisor | `Elango` | `Elango@1234560` | — |
| Supervisor | `Selva` | `Selva@1234560` | — |
| Operator | `Nevill` | `ArmanNevil@123` | — |
| Manager | `Akash` | `123987` | `123123` |
| Admin | `Abilash` | `Abi@2007` | — |
