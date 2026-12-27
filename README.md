# LifePilot AI

> **Tagline:** "Plan your day. Stay on track. Live better."

LifePilot AI is a full-stack AI personal life and productivity operating system built with **Next.js 16**, **NestJS 10**, **PostgreSQL / Prisma 5**, **Redis / BullMQ**, and a **Python FastAPI** AI microservice (plus optional local **Ollama** chat integration).

---

## Project Overview

LifePilot AI combines daily planning, task management, calendar scheduling, habit and goal tracking, study/exam planning, diet/grocery/water tracking, Pomodoro focus sessions, notes, morning briefings, night reviews, global search, voice commands, and analytics into a single web platform with real-time notifications.

---

## Features

- **Authentication & Profile**: Register, login, logout, JWT via HTTP-only cookies (plus Bearer fallback), forgot/reset password flow, and profile preferences.
- **Smart Tasks & Subtasks**: CRUD, categories, priorities (`LOW`, `MEDIUM`, `HIGH`, `URGENT`, `CRITICAL`), filters, sorting, pagination, completion, snooze, reschedule, duplicate, and subtasks.
- **Calendar & Unified Schedule**: Events CRUD, conflict detection, and unified schedule view.
- **AI Task Parser**: Natural-language task extraction with HTML/field sanitization and optional auto-create.
- **AI Daily Planner & "What Should I Do Now?"**: Time-slot daily schedule generation with break insertion, deadline preservation, and action prioritization.
- **Smart Rescheduling**: Detects missed tasks, proposes free slots without mutating deadlines, supports Ask AI advice.
- **AI Chatbot (Local Ollama)**: Multi-conversation chat with user context injection and structured task proposals requiring user confirmation.
- **Habits & Goals**: Daily/weekly/monthly habit tracking with streaks and goals with milestones.
- **Study & Exam Planner**: Study timetables, multi-week exam plans, session toggling, and plan adjustments.
- **Diet & Meal Planner**: Meal plan generation, meal completion toggling, and nutrition summary stats.
- **Grocery List & Water Tracking**: Categorized grocery items (auto-generated from meal plans) and daily hydration logging/targets/reminders.
- **Focus Mode**: Pomodoro/deep-work timer sessions, distraction tracking, today's stats, and focus analytics.
- **Notes**: CRUD, tags, pinning, and AI summarization.
- **Morning Briefing & Night Review**: Daily briefing view/dismiss and night review summary, task rollover, and saved reflections.
- **Smart Notifications**: In-app notifications, 10 category toggles, quiet hours, scheduled/recurring reminders, WebSocket gateway (`/notifications`), and BullMQ/Redis queue (with in-memory fallback when Redis is offline).
- **Global Search**: Cross-entity search (`⌘K` / `Ctrl+K`) across tasks, notes, goals, habits, study, meals, and calendar.
- **Personalization & Analytics**: 8-dimension personalization preferences and daily/weekly/monthly/circadian productivity analytics.
- **Voice Assistant**: Authenticated voice command processing and action confirmation flow.
- **Dark / Light Mode & Responsive UI**: Desktop sidebar, mobile drawer, and mobile bottom navigation.

---

## Architecture

```mermaid
flowchart LR
  User["Browser (Next.js 16 Frontend :3000)"] -->|REST API + Cookies/JWT| Backend["NestJS API Gateway :4000 (/api/v1)"]
  User -.->|Socket.IO /notifications| Backend
  Backend -->|Prisma ORM| Postgres[("PostgreSQL :5432")]
  Backend -->|BullMQ Jobs| Redis[("Redis :6379")]
  Backend -->|HTTP| AIService["FastAPI AI Service :8000"]
  Backend -->|HTTP| Ollama["Ollama Local LLM :11434 (Optional)"]
  AIService -.->|Optional Cloud APIs| CloudLLMs["OpenAI / Gemini / Anthropic"]
```

- **Frontend (`frontend/`)**: Next.js 16.3.8 App Router, React 19, Tailwind CSS v4, Zustand, React Query, Axios.
- **Backend (`backend/`)**: NestJS 10 API gateway with Helmet security headers, cookie-parser, global `ValidationPipe`, `AllExceptionsFilter`, single global `RateLimiterGuard` (`APP_GUARD`), and `JwtAuthGuard` on domain controllers.
- **AI Microservice (`ai-service/`)**: FastAPI + Pydantic service handling natural-language task parsing, "what to do now" planning, daily planning, and smart rescheduling with offline `LocalNLPProvider` fallback.
- **Database (`backend/prisma/`)**: PostgreSQL schema with 20+ Prisma models. Many services also include in-memory fallbacks when PostgreSQL is unreachable during local development.
- **Queue (`backend/src/notifications/`)**: BullMQ backed by Redis when reachable, falling back to an in-memory timer/retry engine when Redis is offline.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js `16.3.8`, React `19.2.8`, TypeScript `5`, Tailwind CSS `4`, Zustand `5`, TanStack Query `5`, Axios, Lucide React, Socket.IO Client |
| **Backend** | NestJS `10.3`, TypeScript `5.3`, Prisma `5.10`, Socket.IO `4.7`, BullMQ `5.1`, ioredis `5.3`, Helmet `8.3`, bcryptjs `3.0`, class-validator |
| **AI Service** | Python `3.10+`, FastAPI, Uvicorn, Pydantic v2, httpx, python-dateutil, pytest |
| **Local LLM (Chat)** | Ollama (default model `llama3.2:1b`) |
| **Data & Cache** | PostgreSQL `16`, Redis `7` |
| **Containerization** | Docker, Docker Compose |

---

## Folder Structure

```text
LifePilote/
├── frontend/                     # Next.js 16 App Router application
│   └── src/
│       ├── app/(auth)/           # Login, register, forgot-password
│       ├── app/(dashboard)/      # 17 authenticated pages (dashboard, tasks, calendar, etc.)
│       ├── components/           # Dashboard, calendar, search, notifications, UI primitives
│       ├── lib/                  # Axios API clients, theme context, notification/sound utils
│       └── store/                # Zustand auth store
├── backend/                      # NestJS 10 API Gateway
│   ├── prisma/
│   │   ├── schema.prisma         # Full PostgreSQL schema
│   │   └── migrations/           # Prisma migrations (note: see Database Setup note below)
│   ├── src/                      # Domain modules (auth, tasks, calendar, ai, notifications, etc.)
│   └── test/                     # TypeScript unit/integration test scripts
├── ai-service/                   # Python FastAPI microservice
│   └── app/
│       ├── providers/            # local_parser, openai, gemini, anthropic, factory
│       ├── routers/              # task_parser.py, planner.py
│       └── schemas/              # Pydantic request/response models
├── docker/                       # Dockerfiles for frontend, backend, ai-service
├── docs/                         # Feature & architecture markdown documentation
├── docker-compose.yml            # Full-stack container orchestration
├── .env.example                  # Root environment variable template
└── test_*.js                     # Root end-to-end feature verification scripts
```

---

## Installation

### Prerequisites

- **Node.js** `>= 20` (note: see Known Limitations regarding Next.js 16 Turbopack on Windows Node 24)
- **npm** `>= 10`
- **Python** `>= 3.10`
- **PostgreSQL** `16` and **Redis** `7` (or Docker Desktop)
- **Ollama** (optional, required for AI Chatbot responses)

### Install Dependencies

```bash
# Backend
npm --prefix backend install

# Frontend
npm --prefix frontend install

# AI Service
pip install -r ai-service/requirements.txt
```

---

## Environment Variables

Copy templates before starting:

```bash
cp .env.example .env
cp ai-service/.env.example ai-service/.env
```

### Root / Backend Variables (`.env` or `backend/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | Set to `production` in production deployments |
| `PORT` | No | `4000` | Backend HTTP port |
| `DATABASE_URL` | Yes (DB) | — | PostgreSQL connection string |
| `JWT_SECRET` | **Yes (prod)** | Dev fallback only | Secret for signing/verifying JWTs (throws in production if unset) |
| `JWT_REFRESH_SECRET` | Recommended | — | Refresh token secret (required by `docker-compose.yml`) |
| `REDIS_HOST` | No | `localhost` | Redis host for BullMQ |
| `REDIS_PORT` | No | `6379` | Redis port |
| `AI_SERVICE_URL` | No | `http://localhost:8000` | FastAPI AI microservice base URL |
| `OLLAMA_BASE_URL` | No | `http://127.0.0.1:11434` | Local Ollama endpoint |
| `OLLAMA_MODEL` | No | `llama3.2:1b` | Default Ollama model name |
| `FRONTEND_URL` | No | `http://localhost:3000` | Default allowed CORS origin |
| `ALLOWED_ORIGINS` | Prod | `FRONTEND_URL` | Comma-separated CORS origin whitelist (HTTP + WebSocket) |
| `POSTGRES_USER` | Docker | `lifepilot` | Docker Postgres username |
| `POSTGRES_PASSWORD` | Docker | `lifepilot_secret` | Docker Postgres password (override in production) |
| `POSTGRES_DB` | Docker | `lifepilot_db` | Docker Postgres database name |

### Frontend Variables (`frontend/.env.local` or build args)

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` | Backend API base URL (baked into client bundle at build time) |
| `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:4000` | Backend Socket.IO origin |

### AI Service Variables (`ai-service/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8000` | FastAPI listen port |
| `HOST` | `0.0.0.0` | FastAPI listen host |
| `LLM_PROVIDER` | `auto` (`local` in `.env.example`) | `local`, `auto`, `openai`, `gemini`, or `anthropic` |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:4000,...` | Comma-separated allowed CORS origins |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | `""` / `gpt-4o-mini` | Optional OpenAI task parser provider |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | `""` / `gemini-1.5-flash` | Optional Gemini task parser provider |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | `""` / `claude-3-5-haiku-20241022` | Optional Anthropic task parser provider |

---

## Database Setup

1. Ensure PostgreSQL is running and `DATABASE_URL` is configured.
2. Generate Prisma Client:

   ```bash
   cd backend
   npx prisma generate
   ```

3. Push schema or apply migrations:

   > **Important:** The initial migration SQL (`backend/prisma/migrations/20261001000000_init_schema/migration.sql`) is currently out of sync with `backend/prisma/schema.prisma` (it is missing `TaskCategory`, `Priority.CRITICAL`, `NotificationPreference`, and `NightReview`). Against a fresh database, use `prisma db push` or regenerate a clean baseline migration before running `prisma migrate deploy` in production.

   ```bash
   npx prisma db push
   ```

---

## AI Setup

- **Task Parser & Planner (`ai-service/`)**: Runs 100% offline using `LocalNLPProvider` when `LLM_PROVIDER=local` (no API keys required). Optionally set `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`.
- **AI Chatbot (Ollama)**: Install [Ollama](https://ollama.com), run `ollama run llama3.2:1b`, and ensure it listens at `OLLAMA_BASE_URL` (`http://127.0.0.1:11434`).

---

## Starting the Services

### Option A: Local Development (separate terminals)

```bash
# 1. AI Service (http://localhost:8000)
cd ai-service
uvicorn app.main:app --reload --port 8000

# 2. Backend API (http://localhost:4000/api/v1)
npm --prefix backend run start:dev

# 3. Frontend Web App (http://localhost:3000)
npm --prefix frontend run dev
```

### Option B: Docker Compose

Ensure `JWT_SECRET` and `JWT_REFRESH_SECRET` are set in `.env`, then run:

```bash
docker compose up --build
```

Note: In `docker-compose.yml`, the backend container does not run `prisma db push` or `prisma migrate deploy` automatically—run schema setup against Postgres before serving production traffic.

---

## API Documentation

Base URL: `http://localhost:4000/api/v1` (the backend also rewrites `/api/*` to `/api/v1/*`).

| Module | Base Path | Key Endpoints |
| --- | --- | --- |
| Health | `/` | `GET /`, `GET /health` |
| Auth | `/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `POST /forgot-password`, `POST /reset-password`, `GET\|PATCH /profile` |
| Tasks | `/tasks` | `GET\|POST /`, `GET\|PUT\|DELETE /:id`, `PATCH /:id/complete`, `PATCH /:id/snooze`, `PATCH /:id/reschedule`, `POST /:id/duplicate`, `POST /:id/subtasks`, `PATCH\|DELETE /:id/subtasks/:subtaskId` |
| Calendar | `/calendar` | `GET\|POST /events`, `GET\|PUT\|DELETE /events/:id`, `GET /schedule`, `POST /check-conflicts` |
| AI | `/ai` | `POST /task-parser`, `GET\|POST /what-to-do-now`, `POST /daily-plan/generate`, `POST /daily-plan/apply`, `GET\|POST /smart-reschedule/detect`, `POST /smart-reschedule/execute`, `POST /smart-reschedule/ask-ai`, `GET /providers`, `GET /ollama/status`, `GET\|POST /conversations`, `GET\|DELETE /conversations/:id`, `POST /chat`, `POST /summarize-note`, `GET /morning-briefing`, `GET\|POST /night-review`, `POST /voice-command`, `POST /voice/confirm` |
| Habits | `/habits` | CRUD + logging/streak endpoints under `/habits` |
| Goals | `/goals` | CRUD + milestones under `/goals` |
| Study | `/study` | `POST /generate-study-plan`, `POST /generate-exam-plan`, `GET /adjustments/check`, `POST /adjustments/apply`, `GET /plans`, `GET /exams`, `PATCH /sessions/:id/toggle`, `GET /stats/summary` |
| Diet | `/diet` | `POST /generate-meal-plan`, `GET /plans`, `GET /plans/:id`, `PATCH /meals/:id/toggle`, `DELETE /plans/:id`, `GET /stats/summary` |
| Groceries | `/groceries` | CRUD + auto-generate from meal plan under `/groceries` |
| Water | `/water` | `GET /today`, `GET /summary`, `POST /log`, `POST /quick-add`, `DELETE /log/:id`, `PATCH /target`, `GET\|POST /reminders` |
| Focus | `/focus` | `POST\|GET /sessions`, `GET /today`, `GET /analytics`, `DELETE /sessions/:id` |
| Notes | `/notes` | `GET\|POST /`, `GET /tags`, `GET\|PATCH\|PUT\|DELETE /:id`, `PATCH /:id/pin`, `POST /:id/summarize` |
| Briefing | `/briefing` | `GET /morning`, `POST /dismiss`, `POST /reset`, `GET /night`, `POST /night/reschedule`, `POST /night/save`, `GET /night/analytics` |
| Notifications | `/notifications` | `GET /`, `GET /unread-count`, `PATCH /:id/read`, `PATCH /mark-all-read`, `DELETE /clear-all`, `DELETE /:id`, `GET\|PATCH /preferences`, `POST /preferences/reset`, `GET\|POST /reminders`, `POST /reminders/recurring`, `GET /jobs/stats`, `GET /jobs/failed`, `POST /jobs/retry/:jobId`, `POST /jobs/retry-failed` |
| Analytics | `/analytics` | `GET /`, `GET /overview`, `GET /insights` |
| Personalization | `/personalization` | `GET\|PUT /`, `PATCH /toggle`, `POST /reset`, `POST /learn` |
| Search | `/search` | `GET /?q=...&category=...&limit=...` |
| Voice | `/voice` | `POST /command`, `POST /confirm`, `GET /history` |

### AI Service Direct Endpoints (`http://localhost:8000`)

- `GET /`, `GET /health`
- `GET /providers` (`/api/v1/providers`)
- `POST /parse-task` (`/api/v1/parse-task`)
- `POST /what-to-do-now` (`/api/v1/planner/what-to-do-now`)
- `POST /daily-plan` (`/api/v1/planner/daily-plan`)
- `POST /smart-reschedule` (`/api/v1/planner/smart-reschedule`)
- `POST /smart-reschedule/ask-ai` (`/api/v1/planner/smart-reschedule/ask-ai`)

---

## Testing

```bash
# Backend unit & integration tests (in-memory fallbacks work if Postgres/Redis are offline)
npm --prefix backend run test:sanitizer
npm --prefix backend run test:auth
npm --prefix backend run test:tasks
npm --prefix backend run test:notifications

# AI Service pytest suite
cd ai-service && pytest -v

# Builds & Type Checks
npm --prefix backend run build
npx --prefix backend tsc --noEmit -p backend/tsconfig.json
npx --prefix frontend tsc --noEmit -p frontend/tsconfig.json
npm --prefix frontend run lint
npm --prefix frontend run build
```

---

## Screenshots

_Add application screenshots to `docs/screenshots/` and link them here:_

- Dashboard Overview — _TBD_
- Tasks & AI Task Parser — _TBD_
- Calendar & Smart Rescheduling — _TBD_
- AI Assistant (Ollama) — _TBD_
- Analytics & Focus Mode — _TBD_

---

## Future Improvements

- Generate a clean baseline Prisma migration matching `schema.prisma` (add `TaskCategory`, `Priority.CRITICAL`, `NotificationPreference`, `NightReview`) and automate migrations in container startup.
- Wire real SMTP/email delivery for password reset tokens (tokens are currently stored in-memory only and omitted from HTTP responses in production).
- Replace in-memory fallback stores in production mode (`NODE_ENV=production`) with fail-fast PostgreSQL/Redis checks, and remove hardcoded mock datasets in `analytics-api.ts`, `focus-api.ts`, `dashboard-api.ts`, and `analytics.service.ts`.
- Connect the frontend `NotificationCenter` to the authenticated Socket.IO `/notifications` gateway (currently polling every 15s).
- Enforce authentication on mutating `AiController` endpoints (`POST /ai/daily-plan/apply`, `POST /ai/smart-reschedule/execute`, `POST /ai/chat`) instead of `@Public()`.
- Resolve the remaining 160 ESLint errors / 170 warnings in `frontend/` and install ESLint in `backend/devDependencies`.
- Wire `what_should_i_do_now` in `ai-service/app/routers/planner.py` to actually invoke external LLM providers when configured.
- Switch `frontend/src/app/layout.tsx` fonts to `next/font/local` or system fonts if offline/air-gapped Docker builds are required.
