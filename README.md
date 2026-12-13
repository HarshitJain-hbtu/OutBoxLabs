# Outbox — Email Job Scheduler

A simple email job scheduler and dashboard built with Express, BullMQ, Redis, Postgres (Prisma), Elasticsearch, Nodemailer (Ethereal), and React.

---

## Setup & Running Locally

You'll need **Node.js 20+** and three free cloud accounts:
- **Supabase Postgres** (database)
- **Redis Cloud** (set eviction policy to `noeviction` so queued jobs aren't dropped)
- **Elastic Cloud** (email search)

You also need a **Google OAuth** client (add your email as a test user while in Testing mode) and a **Slack App** with `incoming-webhook` scope + **ngrok** for the HTTPS callback.

### 1. Environment files
Copy `.env.example` to `.env` in the root folder, and `frontend/.env.example` to `frontend/.env`.

Fill in your keys:
- `DATABASE_URL` — Supabase transaction pooler URL (port `6543`, with `?pgbouncer=true`)
- `DIRECT_URL` — Supabase direct/session URL (port `5432`, used for Prisma migrations)
- `REDIS_URL` — Redis Cloud URL (`rediss://...` if TLS is enabled)
- `ELASTIC_URL` & `ELASTIC_API_KEY` — from Elastic Cloud
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (`http://localhost:4000/auth/google/callback`)
- `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_REDIRECT_URI` (`https://<your-ngrok>.ngrok-free.app/api/slack/callback`)
- `JWT_SECRET` — any random 32+ character string
- `VITE_API_URL` — `http://localhost:4000` (in `frontend/.env`)

Optional tuning vars (have sensible defaults):
- `PORT` (`4000`), `FRONTEND_URL` (`http://localhost:5173`)
- `WORKER_CONCURRENCY` (`5`)
- `MIN_DELAY_BETWEEN_EMAILS_MS` (`2000`)
- `MAX_EMAILS_PER_HOUR_PER_SENDER` (`100`)
- `SENDER_COUNT` (`3`)
- `LOAD_TEST_USER_EMAIL` (defaults to the first user in the DB)

### 2. Run the backend (API + Worker)
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy   # or: npx prisma db push
npm run check               # verifies Postgres, Redis, and Elasticsearch
npm run dev                 # starts Express API on port 4000
```

In a second terminal, start the BullMQ worker:
```bash
cd backend
npm run worker
```

### 3. Run ngrok (for Slack OAuth)
In a third terminal:
```bash
ngrok http 4000
```
Copy the `https://...ngrok-free.app` URL into `SLACK_REDIRECT_URI` in `.env` and add `https://<your-ngrok>.ngrok-free.app/api/slack/callback` to your Slack App's Redirect URLs. (Note: free ngrok URLs change on every restart.)

### 4. Run the frontend
In a fourth terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Ethereal Email Setup
Nothing to configure manually. On first boot, if the `Sender` table is empty, the app creates `SENDER_COUNT` (default `3`) Ethereal test accounts using `nodemailer.createTestAccount()` and saves them in Postgres.

After every email sends, the worker saves its `previewUrl` in Postgres and logs it. You can click **Preview** right from the **Sent** tab, or log in at [ethereal.email](https://ethereal.email) using the credentials stored in the `Sender` table.

---

## How It Works (Architecture)

```
Browser (React)
   │
   ▼
Express API ──► Postgres (source of truth)
   │        ──► Elasticsearch (search index, best-effort)
   │        ──► Redis / BullMQ (delayed jobs + hourly counters)
   │
   ▼
BullMQ Worker ──► Ethereal SMTP (Nodemailer)
              ──► Slack Webhook (when hourly limit is hit)
```

No cron jobs are used anywhere — everything runs on BullMQ delayed jobs. Both the API and worker shut down cleanly on `SIGTERM`.

### Scheduling
When you schedule a batch (`POST /api/emails/schedule`), the API validates the input with `zod`, writes 1 `Batch` and `N` `Email` rows to Postgres in a single transaction (`scheduledAt = startTime + i * delayBetweenMs`, senders picked round-robin), and pushes delayed jobs to BullMQ in chunks of 200 with `jobId = email.id`.

`Batch.delayBetweenMs` spaces out the scheduled times, while the worker's global `MIN_DELAY_BETWEEN_EMAILS_MS` limiter acts as a floor on how fast emails actually leave.

### Persistence on Restart (`reconcile`)
Redis holds the active queue, and Postgres is the source of truth. Because free cloud Redis plans can lose data or restart, both `server.ts` and `worker.ts` run `reconcile()` once on startup:
1. Any email stuck in `processing` for over 5 minutes goes back to `scheduled`.
2. Any `scheduled` email missing from BullMQ is re-added with its remaining delay (or `0` if overdue).

Since `jobId = email.id`, `reconcile()` never creates duplicates. Stalled/failed worker events also reset stuck `processing` rows back to `scheduled`.

### Idempotency
- Deterministic `jobId = email.id` prevents duplicate queue jobs.
- Before sending, the worker runs an atomic Postgres update: `UPDATE Email SET status='processing' WHERE id=? AND status='scheduled'`. If 0 rows match, the job exits.
- Delivery is **at-least-once**: if the worker crashes right after SMTP succeeds but before Postgres updates to `sent`, `reconcile()` could re-send that email once.

### Rate Limiting & Concurrency
- **Concurrency**: controlled by `WORKER_CONCURRENCY` (default `5`), with a global BullMQ limiter of 1 send per `MIN_DELAY_BETWEEN_EMAILS_MS` (`2000ms`).
- **Hourly cap**: an atomic Redis Lua script increments `rate:{senderId}:{YYYYMMDDHH}` (UTC hour). If it passes `Batch.hourlyLimit`, it rolls the job forward instead of failing or dropping it.
- **Rank-based rollover**: excess jobs increment `rollover:{senderId}:{window}` to get a slot `idx`, jump straight to their target future UTC hour (`current + 1 + floor(idx / limit)`), update `scheduledAt` in Postgres, and call `job.moveToDelayed()`. Order is approximately preserved.
- **Slack alerts**: when a sender hits its cap, `notifySlackRateLimit` posts once per sender per hour to the user's Slack webhook (checked via Postgres first, deduped in Redis with `NX EX 3600`).

---

## Features Implemented

**Backend**
- **Auth**: Google OAuth login, httpOnly JWT cookie (`/auth/google`, `/auth/me`, `/auth/logout`).
- **Scheduler**: `POST /api/emails/schedule` with `zod` validation, CSV/recipient dedupe, BullMQ delayed jobs.
- **Persistence & Idempotency**: `reconcile()` on boot, stalled/failed recovery, atomic DB claim.
- **Rate limiting & Concurrency**: Redis Lua hourly counter, rank-based rollover, BullMQ concurrency + global limiter.
- **Multiple Senders**: auto-seeded Ethereal accounts, round-robin assignment, `previewUrl` saved per send.
- **Search**: Elasticsearch indexing (best-effort) and `GET /api/emails/search`.
- **Slack**: OAuth connect/disconnect (`/api/slack/*`) using signed `state`, immediate rate-limit alerts.
- **Queue UI**: `@bull-board/express` mounted at `/admin/queues` (auth-protected).
- **Scripts**: `npm run check` (ping Postgres, Redis, ES) and `npm run load-test` (schedules 1200 emails with `hourlyLimit: 20`).

**Frontend**
- **Login**: clean Google sign-in card.
- **Dashboard**: header with user info & logout, Slack connect/disconnect control, Queue dashboard link, search bar.
- **Compose modal**: subject, body, CSV/TXT upload with live valid/invalid/dedupe count, start time (`datetime-local` -> UTC ISO), delay, hourly limit, inline validation.
- **Tables**: **Scheduled** and **Sent** tabs (with Ethereal **Preview** links), skeleton loaders, empty states, error retry, 10s auto-refresh.
- **UI kit**: custom reusable `Button`, `Input`, `Textarea`, `Modal`, `Table`, `Badge`, `Tabs`, `Toast`, `EmptyState`, `Skeleton`, and `Avatar` components.

---

## Honest Trade-offs
- **Ethereal SMTP** is for testing only — emails don't go to real inboxes.
- **Rate-limit counters live in Redis**, so if a free Redis instance is wiped, hourly counters reset.
- **Shared sender counter**: if two batches with different `hourlyLimit` values share a sender in the same hour, they share the same Redis counter (a warning is logged).
- **Elasticsearch is best-effort**: search index failures log a warning and never block sending.
