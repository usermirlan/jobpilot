# JobPilot

A job-search copilot: a kanban board of applications, AI matching of a vacancy against your resume, and cover letters in Kyrgyz, Russian and English.

**Stack:** NestJS 11 · Drizzle ORM · PostgreSQL 16 · JWT · Swagger · Next.js 16 · React 19 · Tailwind 4 · Jest e2e

## Features
- **Board:** six stages (saved → applied → interview → test → offer / rejected), drag and drop on desktop, stage tabs on mobile.
- **AI match analysis:** each requirement in the vacancy is checked against the resume as *match / partial / missing*, with evidence and tips. Results are saved to the application.
- **Cover letters:** KY / RU / EN, three tones, with a history of earlier drafts. The model is told to use only facts from the resume.
- **Interview prep:** about 10 questions for each vacancy: technical (from the vacancy's requirements), behavioral (STAR, using your real projects) and about the company. Each answer gets a 0–100 score, strengths, improvements and, with an LLM, a sample answer. Readiness is shown as a percentage.
- **Telegram reminders:** link a chat with one tap. You get a heads-up 2 hours before every planned step, a morning digest at 9:00 that lists companies waiting 7+ days, and the `/today` and `/stop` commands.
- **Dashboard:** search funnel, weekly goal ring with a streak, 24-week activity heatmap, upcoming actions, and follow-up suggestions.
- **Offline AI mode:** without `LLM_API_KEY`, the app still analyses vacancies and writes letters using a deterministic rule-based engine. With a key, it uses any OpenAI-compatible API (Groq, OpenAI, OpenRouter), and falls back to the rule-based engine on errors.
- **Auth:** the JWT is stored in an httpOnly cookie. The browser never sees it; the Next.js route handler proxies API calls.
- Light and dark themes; responsive layout with a bottom tab bar on phones.

## Run locally
```bash
docker compose up -d          # PostgreSQL on :5436
cp .env.example .env          # set JWT_SECRET (and optionally LLM_API_KEY)
npm install
npm run seed                  # demo user: demo@jobpilot.dev / demo12345
npm run dev:api               # http://localhost:4000/api   (Swagger: /api/docs)
npm run dev:web               # http://localhost:3100
```
Migrations run automatically when the API starts.

## Deploy (free tier)
| Part | Where | Notes |
|---|---|---|
| Database | **Neon** | Create a project and copy the connection string (`…?sslmode=require`). |
| API | **Render** | *New → Blueprint* picks up `render.yaml`. Fill in `DATABASE_URL`, `WEB_ORIGIN`, and optionally `LLM_API_KEY` and `TELEGRAM_BOT_TOKEN`. Migrations run on boot. |
| Web | **Vercel** | Import the repo, set *Root Directory* to `apps/web`, and set the env var `API_URL=https://<render-app>.onrender.com/api`. |
| Keep awake | **GitHub Actions** | Set the repository variable `API_HEALTH_URL`, and `keepalive.yml` pings the API every 10 minutes so reminders are not delayed. |

## Tests
```bash
npm test     # 20 e2e tests against a real Postgres (set TEST_DATABASE_URL), including a fake Telegram server
```

## Structure
```
apps/api   NestJS: auth, applications, resume, stats, interview, telegram, ai (LLM + offline heuristics), drizzle migrations
apps/web   Next.js App Router: auth, dashboard, application detail, interview prep, resume, settings, /api/p proxy
```
