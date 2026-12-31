# Verve — Influencer Escrow & Autonomous Compliance Protocol

Verve is a full-stack creator collaboration platform that replaces trust-based brand sponsorships with **pre-funded escrow reserves, frame-accurate 30fps video revisions, sub-25ms cached affiliate attribution links, and autonomous multi-day compliance audits**.

> Brand Portal & Landing follow an **Editorial Brutalist** aesthetic; Creator Portal uses a playful **Toy Claymorphism** workspace backed by one unified Express + MongoDB + Redis/BullMQ + Socket.IO architecture.

---

## 1. System Architecture

```mermaid
flowchart LR
  User["Browser (Brand / Creator / Public Click)"] --> Next["Next.js 14 App Router (Vercel / :3000)"]
  Next -->|"Rewrites /api/* /r/* /c/* /demo-post/*"| Caddy["Caddy Reverse Proxy / Express :4000"]
  User -.->|"Socket.IO JWT (/socket.io)"| Express["Express API + Socket.IO Gateway"]
  Caddy --> Express
  Express --> Mongo["MongoDB (Ledger, Campaigns, Collabs, Invoices, Clicks)"]
  Express --> Redis["Redis (Sub-25ms Slug Cache, UNIQ, Rate Bucket, BullMQ)"]
  Redis --> Worker["BullMQ Worker Process (src/worker.ts)"]
  Worker -->|"FFmpeg 720p H.264 + Thumbnails"| R2["Cloudflare R2 (Media & Sec 194J PDFs)"]
  Worker -->|"YouTube Data API v3 / Demo Posts"| Providers["Verification Providers"]
```

## 2. Collaboration State Machine

Every transition is guarded by `@verve/shared` (`transitions.ts`) and executed atomically through `collaboration.service.ts` alongside integer-paise wallet & invoice mutations.

```mermaid
stateDiagram-v2
  [*] --> APPLIED : Creator applies (10 specs + pitch)
  APPLIED --> REJECTED : Brand rejects
  APPLIED --> ACCEPTED : Brand locks base+maxBonus escrow
  ACCEPTED --> DRAFT_SUBMITTED : Creator uploads MP4 -> FFmpeg READY
  DRAFT_SUBMITTED --> CHANGES_REQUESTED : Brand pins timecode notes
  CHANGES_REQUESTED --> DRAFT_SUBMITTED : Creator uploads Draft vN
  DRAFT_SUBMITTED --> APPROVED_TO_POST : Brand approves draft
  APPROVED_TO_POST --> LIVE_MONITORING : Creator submits compliant live post (#ad)
  LIVE_MONITORING --> LIVE_MONITORING : Day checks pass (200 OK + #ad intact)
  LIVE_MONITORING --> BREACHED : 404/Private/Tags removed (2-step confirm)
  BREACHED --> VOID : Brand refunds escrow to wallet
  BREACHED --> COMPLETED : Brand manual override unlocks payout
  LIVE_MONITORING --> COMPLETED : Final day passes -> Invoice UNLOCKED + Sec 194J PDF
  COMPLETED --> RELEASED : Creator withdraws net (after 10% TDS) -> PAID
```

---

## 3. Repository Layout

| Directory | Purpose |
| :--- | :--- |
| [frontend/](file:///d:/Verve/frontend) | Next.js 14 App Router UI (`src/app/brand`, `src/app/creator`, `src/app/invite`, `src/lib/apiClient.ts`, `src/lib/socketClient.ts`) |
| [backend/packages/shared/](file:///d:/Verve/backend/packages/shared) | Strict Zod schemas, integer paise currency/TDS math, state transition tables, domain enums |
| [backend/apps/api/](file:///d:/Verve/backend/apps/api) | Express REST API, Socket.IO gateway, BullMQ workers (`src/worker.ts`), PDFKit Sec 194J generator, idempotent seed (`src/scripts/seed.ts`), Vitest suite |
| [backend/docker-compose.yml](file:///d:/Verve/backend/docker-compose.yml) | Container stack (`redis`, `mongodb`, `api`, `worker`, `caddy`) |
| [BACKEND_PRD.md](file:///d:/Verve/BACKEND_PRD.md) | 11-Phase (`0–10`) backend engineering plan & completion tracker |
| [FRONTEND_PRD.md](file:///d:/Verve/FRONTEND_PRD.md) | Screen-by-screen UI/UX product requirements |
| [DECISIONS.md](file:///d:/Verve/DECISIONS.md) | Key technical trade-offs & architecture decisions |

---

## 4. `/r/:slug` Sub-25ms Redirect Load Benchmark

Measured against the hot redirect server (`GET /r/:slug` using in-memory/Redis cache before heavy middleware, 25 concurrent connections via `autocannon` over `5.01s`):

| Metric | Measured Result |
| :--- | :--- |
| **Average Throughput** | **`2,706 req/s`** (`13,530` HTTP `3xx` redirects in `5.01s`) |
| **Average Latency** | **`8.74 ms`** |
| **p50 Latency** | **`7 ms`** |
| **p90 Latency** | **`13 ms`** |
| **p97.5 Latency** | **`23 ms`** (within `< 25 ms` target) |
| **Errors / Dropped** | **`0`** |

Reproduce anytime from `backend/`:

```bash
pnpm --filter @verve/api benchmark:redirect
```

---

## 5. Local Development Setup

### Prerequisites
- Node.js `>= 22`, `pnpm 10+`
- MongoDB 7 (`127.0.0.1:27017`) and Redis 7 (`127.0.0.1:6379`) — or start via Docker Compose:

```bash
cd backend
docker compose up -d redis mongodb
```

### Install, Seed & Run

1. **Configure Backend**:
   ```bash
   cd backend
   cp .env.example .env
   pnpm install
   pnpm seed        # Safe to run repeatedly; populates 2 orgs, 20 creators, 10 campaigns, all states
   pnpm dev         # Starts Express + Socket.IO API on http://127.0.0.1:4000
   # In a second terminal (when Redis is running):
   pnpm dev:worker  # Starts BullMQ transcoding, verification, settlement & click-flush workers
   ```

2. **Configure Frontend**:
   ```bash
   cd frontend
   cp .env.example .env.local
   pnpm install
   pnpm dev         # Starts Next.js on http://localhost:3000
   ```

### Demo Credentials (`Demo@1234` for all accounts)

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| Brand Owner (SkinCare Co.) | `owner@demo.com` (or `arun@skincare.co`) | `Demo@1234` | Full org, wallet, deposit, breach resolve & accept permissions |
| Brand Campaign Manager | `mgr@demo.com` | `Demo@1234` | Campaigns, screening, draft video review |
| Brand Finance Reviewer | `fin@demo.com` | `Demo@1234` | Wallet deposits, invoices, Sec 194J PDFs, breach resolution |
| Creator (`Aarchi Bhabhor`) | `creator@demo.com` (or `aarchi@creators.in`) | `Demo@1234` | Revisions, approved campaign, live monitoring & unlocked UPI payout |
| Active Team Invite Link | `/invite/verve-demo-invite-2026` | — | Claims `CAMPAIGN_MANAGER` seat on `SkinCare Co.` |

---

## 6. Verification Commands

```bash
# Backend build, typecheck, and full Phases 0-10 Vitest suite
cd backend
pnpm build && pnpm typecheck && pnpm test

# Frontend TypeScript, ESLint, and production build
cd frontend
pnpm exec tsc --noEmit && pnpm lint && pnpm build
```

## 7. Production Deployment (Free-Tier Topology)

- **Frontend (`frontend/`)**: Deploy directly to **Vercel** (`Next.js`), setting `API_ORIGIN` to your backend HTTPS domain (`https://api.yourdomain.com`), `NEXT_PUBLIC_API_ORIGIN`, `NEXT_PUBLIC_DEMO_MODE=true`, `JWT_SECRET` (same 32+ char key as API), and optionally `AUTH_MIDDLEWARE_ENFORCED=true`.
- **Backend + Worker + Redis (`backend/`)**: Deploy via Docker Compose (`docker compose --profile app --profile proxy up -d --build`) on Oracle Cloud Always Free ARM / Render / Railway using MongoDB Atlas M0 + Cloudflare R2 + Caddy auto-HTTPS (`Caddyfile`), triggered automatically via [.github/workflows/deploy.yml](file:///d:/Verve/.github/workflows/deploy.yml).
