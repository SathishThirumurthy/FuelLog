# FuelLog — Deployment reference

Frontend: Vercel · Backend: Render · Database: Supabase · Email: Brevo (HTTP API)

## Render (Web Service)
- Root directory: `fuellog-backend`
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/api/health`

| Env var | Value |
|---|---|
| `DATABASE_URL` | Supabase **Session pooler** string (port 5432). No `?sslmode=` suffix |
| `JWT_SECRET` | random, 48+ chars (`openssl rand -base64 48`) |
| `FRONTEND_URL` | exact Vercel URL, e.g. `https://fuellog.vercel.app` — no trailing slash |
| `BREVO_API_KEY` | Brevo → SMTP & API → API keys |
| `MAIL_FROM` | sender address verified in Brevo |
| `NODE_VERSION` | `20` |

Do NOT set `PORT` (Render sets it) or the `DB_*` variables.

## Vercel
- Root directory: `fuellog-frontend` (Framework: Vite, auto-detected)
- Env var: `VITE_API_URL` = `https://<your-service>.onrender.com/api`
- `vercel.json` rewrites all paths to `index.html` so `/verify` and `/admin` work.
- Env vars are baked in at build time: after changing one, redeploy.

## Supabase
1. SQL Editor → run `database/schema.sql`.
2. `cd fuellog-backend && npm install && node scripts/hash-password.js`
3. SQL Editor → run `database/create_admin.sql` with the hash pasted in (do not commit it).

## Local development
Copy `.env.example` → `.env` in each app. Backend: `npm run dev`. Frontend: `npm run dev`.
