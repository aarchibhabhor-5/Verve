# Verve — Backend Product Requirements Document (BACKEND_PRD.md)

Version 1.0 · December 2026  
Derived Directly From: [`FRONTEND_PRD.md`](./FRONTEND_PRD.md) & [`Verve.md`](./Verve.md)  
Target Stack: Node.js, Express, TypeScript (Strict), MongoDB (Mongoose), Redis + BullMQ, Socket.IO, Cloudflare R2, FFmpeg, PDFKit, Vitest

---

## 1. Live Backend Build Progress Tracker

> [!IMPORTANT]
> This tracker starts strictly at **0** before backend implementation begins and must be upgraded incrementally as each step passes its automated tests and verification gate.

### Summary Counters
- **Overall Progress**: **`100%`** (`[████████████████████]`)
- **Steps Completed**: **`39 / 39`**
- **Phases Completed**: **`11 / 11`** (Phases `0` – `10`)
- **Current Active Step**: `All 11 Phases Complete · End-to-End Full-Stack & Deployment Ready`
- **Tracker Last Updated**: `2026-12-31 (Phases 0–10 completed in d:\Verve)`

### Phase-by-Phase Progress Table

| Phase | Phase Name | Completed Steps | Progress % | Status |
| :--- | :--- | :---: | :---: | :--- |
| **Phase 0** | Monorepo Workspace & Infrastructure Bootstrapping | `3 / 3` | `100%` | `DONE` |
| **Phase 1** | Shared Domain Contracts & Mongoose Schemas | `4 / 4` | `100%` | `DONE` |
| **Phase 2** | Authentication, Sessions, Invites & Team RBAC | `4 / 4` | `100%` | `DONE` |
| **Phase 3** | Transactional Wallet, Escrow Ledger & Simulated Funding | `3 / 3` | `100%` | `DONE` |
| **Phase 4** | Campaign Creation, R2 Cover Assets & Marketplace Discovery | `4 / 4` | `100%` | `DONE` |
| **Phase 5** | Creator Applications, Screening & Collaboration State Machine | `3 / 3` | `100%` | `DONE` |
| **Phase 6** | Direct-to-R2 Video Uploads, FFmpeg Transcoding & Review Studio | `4 / 4` | `100%` | `DONE` |
| **Phase 7** | High-Speed Redirect, Redis Attribution & Click Flushing | `3 / 3` | `100%` | `DONE` |
| **Phase 8** | Live Post Verification, Settlement, PDFs & Deadline Watchdog | `4 / 4` | `100%` | `DONE` |
| **Phase 9** | Real-Time Notifications, Dashboards & Creator Profile APIs | `3 / 3` | `100%` | `DONE` |
| **Phase 10** | Seed Data, Frontend Wiring, Full Test Suite & Deployment | `4 / 4` | `100%` | `DONE` |
| **TOTAL** | **Full Verve Backend** | **`39 / 39`** | **`100%`** | **`DONE`** |

### How to Upgrade This Tracker (Rules)
1. Work phases and steps **in order (`0.1` → `10.4`)** unless unblocked parallel work inside the same phase is complete.
2. Mark a step `[x]` **only after** its implementation and listed Verification Gate (type-check + unit/integration tests) succeed without skipped assertions.
3. Immediately after finishing a step:
   - Change `- [ ] **Step X.Y ...**` → `- [x] **Step X.Y ...**` (`DONE` + date).
   - Increment that row's `Completed Steps` and `Progress %` in the Phase Table (`IN_PROGRESS`, or `DONE` when all steps in the phase reach `[x]`).
   - Recalculate **Overall Steps Completed (`N / 39`)**, **Phases Completed (`P / 11`)**, the percentage bar `round((N / 39) * 100)%`, and **Tracker Last Updated**.

---

## 2. Backend Architecture & Invariants (Aligned with `FRONTEND_PRD.md`)

1. **Integer Currency Standard**: Every INR monetary value (budget, payout, CPC bonus, wallet balance, escrow lock, TDS deduction, invoice net) is stored, validated, and computed as **integer paise** (`1 INR = 100 paise`), matching frontend `formatINR()` inputs.
2. **Single State Machine Owner**: Only `apps/api/src/modules/collaborations/collaboration.service.ts` may mutate `Collaboration.status`, using the transition table in `packages/shared`. Any invalid transition throws `InvalidTransitionError` (HTTP `409`).
3. **Atomic Escrow Ledger**: Wallet deposits, escrow locks, excess returns, breach refunds, and settlement unlocks execute inside MongoDB transactions paired with immutable `WalletTransaction` records; balances can never drop below `0`.
4. **Idempotent Workers**: Every BullMQ job (`verification`, `settlement`, `media`, `watchdog`, `notifications`) uses deterministic job IDs and pre-mutation state checks so duplicate deliveries or retries are safe no-ops.
5. **Frontend Contract Alignment**: Every schema and response incorporates the exact extra fields captured in `FRONTEND_PRD.md` (e.g., 10-field creator pitch specs, `.jpeg/.jpg/.png` campaign cover uploads, tagline & multi-city demographic profile data, 30fps draft metadata, inline frosted alert feed, Sec 194J PDF archive).

---

## 3. Step-by-Step Build Phases (39 Atomic Steps)

### Phase 0: Monorepo Workspace & Infrastructure Bootstrapping (`3 / 3` · `100%` · `DONE`)

- [x] **Step 0.1 — Workspace Layout & Strict Zod Env Configuration** (`DONE` · `2026-12-28`)
  - **Goal**: Set up pnpm workspace layout (`backend/packages/shared`, `backend/apps/api`) inside `d:\Verve\backend`.
  - **Tasks**: Created `backend/pnpm-workspace.yaml`, `backend/package.json`, `backend/tsconfig.base.json`, `backend/.env.example`, and `backend/apps/api/src/config/env.ts` validating `NODE_ENV`, `PORT`, `WEB_ORIGIN`, `API_ORIGIN`, `SHORT_LINK_BASE_URL`, `JWT_SECRET`, `MONGODB_URI`, `REDIS_URL`, `R2_*`, `YOUTUBE_API_KEY`, `RESEND_API_KEY`, `ENABLE_INSTAGRAM`, `VERIFY_INTERVAL_MS`, `VERIFY_CONFIRM_DELAY_MS`, `WATCHDOG_INTERVAL_MS`, `TDS_RATE`, `DEMO_MODE`.
  - **Verification**: `env.test.ts` (4 tests) passed + compiled `dist/server.js` fails fast (`exit 1`) on missing required vars.
- [x] **Step 0.2 — Docker Compose, Redis AOF & DB Connections** (`DONE` · `2026-12-28`)
  - **Goal**: Provision local Redis (AOF persistence), Caddyfile proxy template, and resilient Mongoose + ioredis connection singletons.
  - **Tasks**: Created `backend/docker-compose.yml`, `backend/Caddyfile`, `backend/apps/api/src/db/mongo.ts`, and `backend/apps/api/src/db/redis.ts` with bounded health pings & graceful shutdown hooks.
  - **Verification**: `docker compose config -q` exited `0`; `tsc` build and strict typecheck passed.
- [x] **Step 0.3 — Express Core, Middleware Pipeline & `/health`** (`DONE` · `2026-12-28`)
  - **Goal**: Stand up the base Express app and worker entry point (`backend/apps/api/src/server.ts`, `app.ts`, `worker.ts`).
  - **Tasks**: Configured `helmet`, `cors` locked to `WEB_ORIGIN`, `cookie-parser`, `correlationIdMiddleware` (`X-Request-Id`), `pino-http` structured logs, central `errorHandler` (`{ error: { code, message, details? } }`), `notFoundHandler`, and `GET /health` checking Mongo & Redis latency.
  - **Verification**: `health.test.ts` (3 Supertest integration tests: `200 ok`, `503 degraded`, `X-Request-Id`, `404` envelope) passed; full workspace build, typecheck, and `8` total Vitest tests passed.

---

### Phase 1: Shared Domain Contracts & Mongoose Schemas (`4 / 4` · `100%` · `DONE`)

- [x] **Step 1.1 — `packages/shared` Enums, Transitions & Zod Schemas** (`DONE` · `2026-12-28`)
  - **Goal**: Export single-source TypeScript types, enums, and Zod schemas shared by `apps/api` and `frontend/`.
  - **Tasks**: Implemented `backend/packages/shared/src/{enums.ts,transitions.ts,currency.ts,schemas.ts,index.ts}` covering all domain enums, `ALLOWED_TRANSITIONS`, integer paise & TDS math, `CreateCampaignSchema`, `ApplyCampaignSchema` (all 10 creator specs), and query/mutation schemas.
  - **Verification**: `domain.test.ts` (4 tests) + `smoke.test.ts` (1 test) passed.
- [x] **Step 1.2 — User, CreatorProfile, Organization & Invite Schemas** (`DONE` · `2026-12-28`)
  - **Goal**: Persist multi-tenant accounts and creator media kits matching `/creator/profile` and `/invite/[token]`.
  - **Tasks**: Implemented `User.model.ts` (lowercase unique email, `toJSON` password strip & UPI masking, single-line audience demographic arrays), `Organization.model.ts` (unique slug & integer balances), and `Invite.model.ts` (unique `tokenHash`).
  - **Verification**: Live MongoDB 8.0.13 index & serialization assertions in `models.test.ts` passed.
- [x] **Step 1.3 — Campaign, Collaboration & Invoice Schemas** (`DONE` · `2026-12-28`)
  - **Goal**: Persist campaign briefs (`coverImage`, `code`), 10-stage collaborations, and statutory Sec 194J invoices.
  - **Tasks**: Implemented `Campaign.model.ts`, `Collaboration.model.ts` (storing 10 creator specs, `drafts[]`, `comments[]`, partial-unique `trackingSlug`, `verificationLogs[]`, `breach`, `auditTrail[]`, unique `(campaignId, creatorId)`), and `Invoice.model.ts`.
  - **Verification**: Duplicate `(campaignId, creatorId)`, invoice uniqueness, and partial `trackingSlug` assertions in `models.test.ts` passed.
- [x] **Step 1.4 — WalletTransaction, ClickEvent, Notification & ConversionEvent Schemas** (`DONE` · `2026-12-28`)
  - **Goal**: Persist financial audit trails, click analytics, notifications, and optional P2 order conversions.
  - **Tasks**: Implemented `WalletTransaction.model.ts`, `ClickEvent.model.ts` (90-day TTL index `7,776,000s` on `ts`), `Notification.model.ts`, `ConversionEvent.model.ts`, and `models/index.ts` (`syncAllModelIndexes`).
  - **Verification**: Collection TTL index & conversion deduplication assertions verified in `models.test.ts` (all 16 workspace tests passing).

---

### Phase 2: Authentication, Sessions, Invites & Team RBAC (`4 / 4` · `100%` · `DONE`)

- [x] **Step 2.1 — Auth Register, Login, Logout, Me & Socket Token** (`DONE` · `2026-12-28`)
  - **Goal**: Power `/login`, `/brand/login`, and `/creator/login` Sign In and Sign Up tabs.
  - **Tasks**: Implemented `backend/apps/api/src/modules/auth/{auth.service.ts,auth.routes.ts}`, `utils/crypto.ts` (`bcryptjs`), `utils/jwt.ts` (`verve_token` HS256 7d `httpOnly` `SameSite=Lax` cookie + 5m socket token), `/api/v1/auth/{register,login,logout,me,socket-token}` returning `showBrandOpening`.
  - **Verification**: `phase2.test.ts` verified Brand & Creator registration, cookie flags, duplicate email `409`, bad password `401`, `/me`, `/socket-token`, and `/logout`.
- [x] **Step 2.2 — RBAC Guards, Rate Limiters & Next.js Middleware Wiring** (`DONE` · `2026-12-28`)
  - **Goal**: Enforce strict role and tenant boundaries on every API route and frontend workspace route.
  - **Tasks**: Implemented `middleware/auth.ts` (`createRequireAuth`, `requireCreator`, `requireBrandAccount`, `requireOrgMember`, `requireOrgRole`, `assertCreatorOwnership`), `middleware/rateLimit.ts`, `frontend/next.config.mjs` (`/api/*`, `/r/*`, `/demo-post/*`, `/health` rewrites), and `frontend/src/middleware.ts` (`jose` JWT checks isolating `/brand/*` vs `/creator/*`).
  - **Verification**: `phase2.test.ts` verified `403` isolation for `CAMPAIGN_MANAGER`, `FINANCE_REVIEWER`, and `CREATOR`; frontend `tsc --noEmit` & `npm run lint` passed.
- [x] **Step 2.3 — Invite Token Validation & Acceptance Flow** (`DONE` · `2026-12-28`)
  - **Goal**: Power `/invite/[token]` across `VALID`, `EXPIRED`, and `USED` states.
  - **Tasks**: Implemented `modules/invites/{invite.service.ts,invite.routes.ts}`, SHA-256 `tokenHash`, 7-day expiry, `GET /api/v1/invites/:token`, `POST /api/v1/invites/:token/accept` (`new_user` & `existing_user`), and `integrations/email.ts` (Resend API + console fallback).
  - **Verification**: `phase2.test.ts` verified `VALID`, `EXPIRED` (`410` accept), `USED` (`409` re-accept), plus `new_user` & `existing_user` onboarding.
- [x] **Step 2.4 — Organization Profile & Team Member Endpoints** (`DONE` · `2026-12-28`)
  - **Goal**: Power `/brand/settings/team`.
  - **Tasks**: Implemented `modules/orgs/{org.service.ts,org.routes.ts}` supporting `POST /api/v1/orgs`, `GET/PATCH /orgs/:orgId`, `GET /orgs/:orgId/members`, `POST /orgs/:orgId/invites`, and `PATCH/DELETE /orgs/:orgId/members/:userId` enforcing `>= 1` active `OWNER`.
  - **Verification**: `phase2.test.ts` verified sole-Owner demotion/removal blocks (`409`), role changes, and roster queries.

---

### Phase 3: Transactional Wallet, Escrow Ledger & Simulated Funding (`3 / 3` · `100%` · `DONE`)

- [x] **Step 3.1 — Atomic `wallet.service.ts` Engine** (`DONE` · `2026-12-28`)
  - **Goal**: Centralize all money movements in atomic Mongo transactions.
  - **Tasks**: Implemented `backend/apps/api/src/db/transactions.ts` (`runWithOptionalTransaction` auto-detecting replica-set ACID sessions vs guarded conditional `$inc` + rollback on standalone nodes) and `backend/apps/api/src/modules/wallet/wallet.service.ts` (`depositFunds`, `lockEscrow`, `releaseSettlementEscrow`, `refundEscrow`, `recordPayoutTransaction`).
  - **Verification**: `phase3.test.ts` verified non-negative balance invariants, concurrent double-lock safety (`1` succeeds, `1` fails `INSUFFICIENT_FUNDS`), excess settlement return, refund, and atomic rollback on ledger write error.
- [x] **Step 3.2 — Brand Wallet, Deposit & Ledger Endpoints** (`DONE` · `2026-12-28`)
  - **Goal**: Power `/brand/wallet` Reserve Cards, `Deposit Funds (Simulated)`, and Transaction History.
  - **Tasks**: Implemented `wallet.routes.ts` (`GET /api/v1/orgs/:orgId/wallet`, `POST /deposit`, `GET /transactions`) strictly guarded by `OWNER` & `FINANCE_REVIEWER` RBAC plus cross-package `ZodError` `400` validation fixes.
  - **Verification**: `phase3.test.ts` verified deposit minimum validation (`400`), reserve math, newest-first pagination, and `403` isolation for `CAMPAIGN_MANAGER`.
- [x] **Step 3.3 — Invoice Registry & Mark-Paid Endpoint** (`DONE` · `2026-12-28`)
  - **Goal**: Power the Invoices table and `Mark Paid` workflow on `/brand/wallet`.
  - **Tasks**: Implemented `modules/invoices/{invoice.service.ts,invoice.routes.ts}` supporting `GET /api/v1/orgs/:orgId/invoices?status=`, `GET /api/v1/invoices/:id` (org finance + owning creator isolation), and `POST /api/v1/invoices/:id/mark-paid` (`UNLOCKED -> PAID`, `PAYOUT` ledger entry, creator `Notification`).
  - **Verification**: `phase3.test.ts` verified status filtering, `LOCKED`/`PAID` `409` rejection, `403` role/ownership bounds, and notification creation (all 21 workspace tests passing).

---

### Phase 4: Campaign Creation, R2 Cover Assets & Marketplace Discovery (`4 / 4` · `100%` · `DONE`)

- [x] **Step 4.1 — Cloudflare R2 S3 Client & Cover Upload Presigner** (`DONE` · `2026-12-28`)
  - **Goal**: Replace client DataURL uploads in `/brand/campaigns/new` with R2 storage while preserving preset category image URLs.
  - **Tasks**: Implemented `backend/apps/api/src/integrations/r2.ts` (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, SigV4 upload/download presigning, `headObject`, `deleteObject`) and `POST /api/v1/campaigns/cover-upload-url` enforcing `.jpeg`/`.jpg`/`.png` `<= 5 MB`.
  - **Verification**: `phase4.test.ts` verified `.webp`, `.gif`, and `> 5MB` failures (`400`) and SigV4 signed R2 URLs.
- [x] **Step 4.2 — Brand Campaign CRUD, Publish & Close Endpoints** (`DONE` · `2026-12-28`)
  - **Goal**: Power `/brand/campaigns` and the 4-step `/brand/campaigns/new` wizard (`Draft` & `Publish`).
  - **Tasks**: Implemented `modules/campaigns/{campaign.service.ts,campaign.routes.ts}` supporting `POST/GET/PATCH /api/v1/campaigns*`, `DRAFT->OPEN` (`publish`), `OPEN->ACTIVE` (`close`), limited `OPEN` field locks, and `OWNER`/`CAMPAIGN_MANAGER` write isolation.
  - **Verification**: `phase4.test.ts` verified CRUD, immutable-field `409` on `OPEN` campaigns, `FINANCE_REVIEWER` read-only isolation (`403` write, `200` list), and `conversionKey` hiding.
- [x] **Step 4.3 — Creator Marketplace Filtering & Brief Endpoint** (`DONE` · `2026-12-28`)
  - **Goal**: Power `/creator/marketplace` (search, niche, compensation, deadline filters) and `/creator/campaigns/[campaignId]`.
  - **Tasks**: Implemented `modules/marketplace/{marketplace.service.ts,marketplace.routes.ts}` serving `GET /api/v1/marketplace/campaigns` (`q`, `niche`, `compensationType`, `deadlineBefore`, pagination, `appliedByMe`, `slotsLeft`) and `GET /marketplace/campaigns/:id`.
  - **Verification**: `phase4.test.ts` verified niche/search/compensation filters and `404` hiding for `DRAFT` campaigns.
- [x] **Step 4.4 — Brand Campaign Analytics & Timeseries Endpoints** (`DONE` · `2026-12-28`)
  - **Goal**: Power the `Analytics & ROI` tab in `/brand/campaigns/[campaignId]`.
  - **Tasks**: Implemented `GET /api/v1/campaigns/:id/analytics` (per-creator unique non-bot clicks, conversions, blended CPC, ROI utilization) and `GET /api/v1/campaigns/:id/analytics/timeseries?interval=day`.
  - **Verification**: `phase4.test.ts` verified click/bot/conversion aggregation accuracy, daily sorted series, and Creator `403` block (all `23` workspace tests passing).

---

### Phase 5: Creator Applications, Screening & Collaboration State Machine (`3 / 3` · `100%` · `DONE`)

- [x] **Step 5.1 — `collaboration.service.ts` State Machine Engine** (`DONE` · `2026-12-28`)
  - **Goal**: Enforce strict state transitions across the entire lifecycle.
  - **Tasks**: Implemented `InvalidTransitionError` (HTTP `409`), `transitionCollaboration` in `modules/collaborations/collaboration.service.ts` (conditional atomic status update validating `ALLOWED_TRANSITIONS`, `auditTrail` append, notifications), `integrations/realtime.ts` publisher bridge, and session passthrough in `wallet.service.ts`.
  - **Verification**: `phase5.test.ts` verified every valid & invalid pair across the entire 10×10 `CollaborationStatus` matrix (100 pairs) + realtime events.
- [x] **Step 5.2 — Creator Application Submission & Collaboration Listing** (`DONE` · `2026-12-28`)
  - **Goal**: Persist the rich 10-spec Creator application form from `/creator/campaigns/[campaignId]` and list active deals.
  - **Tasks**: Implemented `POST /api/v1/campaigns/:id/apply` (`ApplyCampaignSchema` 10-spec payload + `OPEN`/deadline/slot/duplicate guards + `applicantCount`), `GET /api/v1/creator/collaborations`, and role-scoped `GET /api/v1/collaborations/:id` (`collaboration.routes.ts`).
  - **Verification**: `phase5.test.ts` verified duplicate `409`, `COUNTER_QUOTE` paise persistence, `appliedByMe` sync, `403` isolation, and brand/creator projection boundaries.
- [x] **Step 5.3 — Brand Applicant Screening, Accept (Escrow Lock) & Reject** (`DONE` · `2026-12-28`)
  - **Goal**: Power the Applicants tab, Slide-Over Media Kit Drawer, and Collaborations tab on `/brand/campaigns/[campaignId]`.
  - **Tasks**: Implemented `GET /api/v1/campaigns/:id/applicants` (`niche`, `followerTier`, `minEngagement`, `minReliability`, `status`, `sort`), `GET /api/v1/campaigns/:id/collaborations`, `GET /api/v1/creators/:id/public-profile`, `POST /api/v1/collaborations/:id/accept` (atomic campaign slot/budget `$expr` claim, `lockEscrow` integration + standalone rollback compensation, `LOCKED` invoice, `accepted` notification), and `POST /api/v1/collaborations/:id/reject` (`RejectCollaborationSchema`).
  - **Verification**: `phase5.test.ts` verified `FINANCE_REVIEWER`/`CREATOR` `403` blocks, `INSUFFICIENT_FUNDS` `400` rollback, public profile payout masking, and concurrent 1-slot accept race safety (`26` total workspace tests passing).

---

### Phase 6: Direct-to-R2 Video Uploads, FFmpeg Transcoding & Review Studio (`4 / 4` · `100%` · `DONE`)

- [x] **Step 6.1 — Draft MP4 Presigner & Upload Completion Endpoint** (`DONE` · `2026-12-28`)
  - **Goal**: Power `.mp4` uploads in `/creator/collaborations/[collabId]`.
  - **Tasks**: Implemented `POST /api/v1/collaborations/:id/drafts/upload-url` (`.mp4` + `video/mp4`, size `<= MAX_UPLOAD_MB`, allowed in `ACCEPTED` & `CHANGES_REQUESTED`, creating `PENDING` draft version `N`) and `POST /api/v1/collaborations/:id/drafts/:version/complete` (R2 `headObject` verification + idempotent `queues/media.queue.ts` BullMQ job `media-{collabId}-v{version}`) in `modules/drafts/{draft.service.ts,draft.routes.ts}`.
  - **Verification**: `phase6.test.ts` verified non-MP4/oversized/wrong-state `400`/`409`, missing R2 object `400 DRAFT_UPLOAD_NOT_FOUND`, and deterministic job dispatch.
- [x] **Step 6.2 — BullMQ `media` Transcoding & Thumbnail Worker** (`DONE` · `2026-12-28`)
  - **Goal**: Generate 720p H.264 `+faststart` preview video & thumbnail for `/brand/collaborations/[collabId]/review`.
  - **Tasks**: Implemented `integrations/r2.ts` `downloadToFile`/`uploadFile`, `workers/media.worker.ts` (bundled `ffmpeg-static` + `ffprobe-static` via `fluent-ffmpeg`, probing `durationSec` & `fps`, transcoding <=720p H.264 `+faststart` preview & 1s JPEG thumbnail, deleting raw R2 file, calling `transitionCollaboration(..., "DRAFT_SUBMITTED")`, emitting `draft.processed`, retaining raw object on final-attempt `FAILED`), and `worker.ts` lifecycle wiring.
  - **Verification**: `phase6.test.ts` ran `processMediaJob` on a real generated `.mp4` fixture producing valid preview + JPEG thumbnail, deleting `rawKey`, and verifying idempotent duplicate skipping & final-attempt `FAILED` handling.
- [x] **Step 6.3 — Signed Draft Playback & Timestamped Timeline Comments** (`DONE` · `2026-12-28`)
  - **Goal**: Power the 30fps Video Review Studio (`brand_collab_review.tsx`) and read-only Creator Timeline Notes (`creator_collaboration_studio.tsx`).
  - **Tasks**: Implemented `GET /api/v1/collaborations/:id/drafts/:version` (short-lived signed R2 GET URLs for `previewUrl`/`thumbUrl`, metadata, `?unresolved=true` filter, ascending `timestampSec` comments), plus Brand `OWNER`/`CAMPAIGN_MANAGER`-restricted `POST .../comments`, `PATCH .../comments/:commentId`, and `DELETE .../comments/:commentId`.
  - **Verification**: `phase6.test.ts` verified `CREATOR`/`FINANCE_REVIEWER` `403` comment blocks, cross-tenant `403` isolation, ascending timestamp sort, and resolve toggles.
- [x] **Step 6.4 — Request Changes & Approve to Post Actions** (`DONE` · `2026-12-28`)
  - **Goal**: Power Brand review decisions on latest draft versions only.
  - **Tasks**: Implemented `POST /api/v1/collaborations/:id/drafts/:version/request-changes` (`400 COMMENTS_REQUIRED` if 0 comments -> `CHANGES_REQUESTED`) and `.../approve` (`APPROVED_TO_POST`), enforcing `409 DRAFT_VERSION_LOCKED` on older versions and dispatching Creator notifications + realtime events.
  - **Verification**: `phase6.test.ts` verified older `v1` immutability (`409`) after `v2` upload, Creator revision/approval notifications, and latest `v2` approval (`27` total workspace tests passing).

---

### Phase 7: High-Speed Redirect, Redis Attribution & Click Flushing (`3 / 3` · `100%` · `DONE`)

- [x] **Step 7.1 — Idempotent Attribution Link Generator** (`DONE` · `2026-12-31`)
  - **Goal**: Power the one-click `Generate Link` panel in `/creator/collaborations/[collabId]`.
  - **Tasks**: Implemented `modules/attribution/{attribution.store.ts,attribution.service.ts,attribution.routes.ts}` (`POST /api/v1/collaborations/:id/tracking-link` allowed from `ACCEPTED` onward, atomic 8-char `trackingSlug` allocation with concurrent idempotency, 1h Redis slug caching with precomputed UTM URL, returning `{ slug, shortUrl, utmUrl }`).
  - **Verification**: `phase7.test.ts` verified sequential & parallel idempotency, `403` creator ownership isolation, and `409` pre-accept blocking.
- [x] **Step 7.2 — Sub-25ms Public Redirect `GET /r/:slug` (and `/c/:slug`)** (`DONE` · `2026-12-31`)
  - **Goal**: Redirect tracked links cleanly with bot detection & Redis-down resilience.
  - **Tasks**: Mounted `createRedirectRouter` in `app.ts` ahead of `helmet`/`cors`/`pinoHttp`/`cookieParser`/`express.json`; reads slug cache with MongoDB fallback, appends `utm_source=verve&utm_medium=influencer&utm_campaign={campaignId}&utm_content={slug}`, returns `302` (`Cache-Control: no-store`), flags crawler/flood bots, tracks 24h `SET NX` uniques, and pushes pipelined `HINCRBY`/`RPUSH` telemetry. Unknown slug returns `404`.
  - **Verification**: `phase7.test.ts` verified UTM `302` redirects, unique vs duplicate clicks, bot UA + rate-flood detection, `404` unknown slugs, and null/throwing Redis MongoDB fallback.
- [x] **Step 7.3 — Async Click Batch Flusher & Benchmark Script** (`DONE` · `2026-12-31`)
  - **Goal**: Persist click events to MongoDB without slowing redirects.
  - **Tasks**: Implemented `flushClickQueueBatch` + BullMQ repeatable `workers/clickFlusher.worker.ts` (wired into `worker.ts`) draining `clicks:queue` via `LPOP`, bulk inserting `ClickEvent`, and incrementing `Collaboration.verifiedClicks` (`bulkWrite`); added `autocannon` harness `scripts/benchmark-redirect.ts` (`pnpm --filter @verve/api benchmark:redirect`).
  - **Verification**: `phase7.test.ts` verified ClickEvent flush, analytics totals, & zero double counting; isolated-process `autocannon` benchmark (25 concurrent connections, 5s cached run) recorded `2,706 req/s` avg, `p50=7ms`, `p90=13ms`, `p97.5=23ms` (`< 25ms` target, `0` errors; `28` total workspace tests passing).

---

### Phase 8: Live Post Verification, Settlement, PDFs & Deadline Watchdog (`4 / 4` · `100%` · `DONE`)

- [x] **Step 8.1 — Verification Providers & Live Post Submission APIs** (`DONE` · `2026-12-31`)
  - **Goal**: Power live URL submission in Creator Studio and live demo simulation triggers.
  - **Tasks**: Implemented `PostProvider` adapter interface in `modules/verification/providers.ts` (`YouTubeProvider` Data API v3 with 30s cache & Shorts/youtu.be ID normalization, `DemoProvider` backed by `DemoPost.model.ts`, flagged `InstagramProvider`), `POST /api/v1/collaborations/:id/live-post`, `POST /collaborations/:id/verify-now`, and `DEMO_MODE` endpoints (`POST /api/v1/demo/posts`, `POST /.../delete`, `PATCH /api/v1/demo/posts/:id`, public `GET /demo-post/:id`) in `verification.service.ts` & `verification.routes.ts`.
  - **Verification**: `phase8.test.ts` verified YouTube Shorts normalization, 30s cache, missing `#ad` & `private` video keeping `APPROVED_TO_POST` with explicit error reasons, `Instagram` feature flag, and `DEMO_MODE=false` 404 guards.
- [x] **Step 8.2 — Idempotent BullMQ `verification` Worker & Breach Handling** (`DONE` · `2026-12-31`)
  - **Goal**: Run Day `1..N` audits (`VERIFY_INTERVAL_MS`), detect deletions/non-compliance with confirmation delay, and freeze payouts on breach.
  - **Tasks**: Implemented `queues/lifecycle.queues.ts`, `workers/verification.worker.ts`, and `processVerificationJob` checking `dayNumber === daysVerified + 1` & `status === LIVE_MONITORING` (throwing transient 5xx/429 errors safely for backoff retries, scheduling 60s confirm checks before `BREACHED`, freezing invoice, canceling pending jobs, penalizing creator `reliabilityScore`, alerting Brand + emailing Owners, queuing `settle-{collabId}` at `contractedDays`), plus `POST /api/v1/collaborations/:id/resolve-breach` (`REFUND` vs `RELEASE`).
  - **Verification**: `phase8.test.ts` with Vitest fake timers proved 5-day, 10-day, and 30-day happy paths, Day-3 confirmed breach freeze, false-alarm recovery, transient error retry safety, duplicate job idempotency, and breach refund escrow return.
- [x] **Step 8.3 — Settlement Worker, Server-Side `pdfkit` Sec 194J PDF & Creator Payout** (`DONE` · `2026-12-31`)
  - **Goal**: Unlock escrow, archive Sec 194J PDF receipts in R2, and support `/creator/earnings` withdrawals & `/brand/wallet` invoice PDFs.
  - **Tasks**: Implemented `integrations/pdfGenerator.ts` (`pdfkit` `%PDF-1.4` certificate + audit log), `modules/settlement/settlement.service.ts` & `workers/settlement.worker.ts` (`COMPLETED`, capped click bonus, 10% TDS split, transactional `releaseSettlementEscrow`, excess budget return, `UNLOCKED` invoice, creator stats update, independent retryable R2 PDF archival), `GET /api/v1/invoices/:id/pdf`, and `POST /api/v1/creator/payouts/:invoiceId/withdraw`.
  - **Verification**: `phase8.test.ts` proved settlement idempotency, capped bonus vs partial excess wallet return, R2 PDF failure resilience without rolling back escrow unlock, valid `%PDF-1.4` buffer verification, signed PDF `302` redirect, and creator withdrawal.
- [x] **Step 8.4 — Stalled-Workflow & Deadline Watchdog Worker** (`DONE` · `2026-12-31`)
  - **Goal**: Automate creator draft reminders, unsubmitted slot recovery, and slow brand review escalations.
  - **Tasks**: Implemented `runWatchdogSweep` & BullMQ repeatable `workers/watchdog.worker.ts` (wired into `worker.ts`) handling single 48h creator reminders (`draftReminderSentAt`), >=72h overdue `ACCEPTED -> RELEASED` slot/escrow refunds + voided invoices, and 72h-throttled Brand review nudges (`lastBrandNudgeAt`).
  - **Verification**: Fake-clock tests in `phase8.test.ts` proved single 48h reminder, exact 72h overdue escrow/slot release, and zero duplicate spam (`32` total workspace tests passing).

---

### Phase 9: Real-Time Notifications, Dashboards & Creator Profile APIs (`3 / 3` · `100%` · `DONE`)

- [x] **Step 9.1 — Socket.IO Gateway, Notifications API & Resend Emailer** (`DONE` · `2026-12-31`)
  - **Goal**: Power live events (`notification.created`, `collaboration.updated`, `verification.checked`, `breach.detected`, `draft.processed`), Brand Header Bell, and Creator Frosted Notification Dropdown.
  - **Tasks**: Implemented `integrations/socket.ts` authenticated via 5m `verifySocketToken` joining `user:${sub}` & verified `org:${orgId}`, attached to HTTP server in `server.ts`, added `modules/notifications/{notification.service.ts, notification.routes.ts}` (`GET /api/v1/notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`), and wired transactional email dispatchers with dev console fallback.
  - **Verification**: `phase9.test.ts` verified live TCP Socket.IO authentication, room isolation, and notification read/read-all state updates.
- [x] **Step 9.2 — Aggregated Brand Dashboard, Creator Dashboard & Creator Earnings APIs** (`DONE` · `2026-12-31`)
  - **Goal**: Supply single-call hydrated payloads for `/brand/dashboard`, `/creator/dashboard`, and `/creator/earnings`.
  - **Tasks**: Implemented `modules/dashboards/{dashboard.service.ts, dashboard.routes.ts}` (`GET /api/v1/brand/dashboard`, `GET /api/v1/creator/dashboard`, `GET /api/v1/creator/earnings`) stripping `conversionKey` and computing exact KPI/escrow/bonus/TDS totals.
  - **Verification**: `phase9.test.ts` confirmed indexed aggregation parity across Brand/Creator KPIs, pending drafts, monitoring deals, and unlocked payout invoices.
- [x] **Step 9.3 — Creator Profile, Structured Audience Splits & Portfolio APIs (+ P2 Conversions)** (`DONE` · `2026-12-31`)
  - **Goal**: Power `/creator/profile` Media Kit updates (`displayName`, `tagline`, `bio`, `niches`, `topCities`/`ageSplit`/`genderSplit` lines, masked UPI/Bank) and Brand Applicant Drawer sync.
  - **Tasks**: Implemented `modules/creators/{creator.service.ts, creator.routes.ts}` (`GET/PUT /api/v1/creators/me/profile`, `PUT /creators/me/onboarding`, `POST /api/v1/creators/me/portfolio/upload-url`, `POST /creators/me/portfolio`) and P2 `recordConversionPostback` (`POST /api/v1/conversions` in `attribution.service.ts` with `orderId` deduplication).
  - **Verification**: `phase9.test.ts` confirmed profile masking, instant Brand Applicant Drawer sync, portfolio clip creation, and conversion deduplication.

---

### Phase 10: Seed Data, Frontend Wiring, Full Test Suite & Deployment (`4 / 4` · `100%` · `DONE`)

- [x] **Step 10.1 — Idempotent Seed Script (`pnpm seed`)** (`DONE` · `2026-12-31`)
  - **Goal**: Populate demo accounts and domain data aligned with current Verve UI showcase entities.
  - **Tasks**: Implemented `backend/apps/api/src/scripts/seed.ts` seeding 2 orgs (`SkinCare Co.` Owner `owner@demo.com` / `arun@skincare.co`, `mgr@demo.com`, `fin@demo.com`, plus `Tranca Streetwear` with `Demo@1234`), 20 creators (`creator@demo.com` `Aarchi Bhabhor`, `aarchi@creators.in`, `pooja@creators.in`, etc.), 10 market campaigns, 15 collaborations spanning all states, 14-day `ClickEvent` analytics, sample drafts/comments, wallet ledger, invoices, demo posts, notifications, and active invite (`verve-demo-invite-2026`).
  - **Verification**: Running `pnpm seed` twice back-to-back produces identical deterministic counts with zero duplicate key errors.
- [x] **Step 10.2 — Wire Frontend Components & Clean Legacy Mock Files** (`DONE` · `2026-12-31`)
  - **Goal**: Replace mock arrays and `localStorage` bridges in `frontend/src/` with typed API client + real `fetch`/Socket.IO integration (retaining optional `DEMO_MODE` action buttons).
  - **Tasks**: Added `frontend/src/lib/apiClient.ts` & `socketClient.ts`, wired Login/Register/Invites, Brand Header Bell + Creator Frosted Notifications Dropdown (`creatorNotificationsContext.tsx`), all 6 Brand Portal modules (`dashboard`, `campaigns`, `campaigns/new` with R2 cover upload, `campaigns/[id]` command center + analytics, `review` 30fps studio, `wallet`, `settings/team`), and all 6 Creator Portal modules (`dashboard`, `marketplace`, `campaigns/[id]` apply, `collaborations` studio with MP4 presign/tracking/live-post, `earnings` with UPI withdrawal & backend `?download=1` PDF receipts, `profile`), and deleted unused legacy `frontend/src/app/creator/notifications/creator_notifications.tsx`.
  - **Verification**: `pnpm exec tsc --noEmit`, `pnpm lint`, and `pnpm build` in `frontend/` passed with zero errors.
- [x] **Step 10.3 — CI Test Suite (Vitest, Supertest, E2E Happy Path) & Load Report** (`DONE` · `2026-12-31`)
  - **Goal**: Guarantee automated backend quality on every commit.
  - **Tasks**: Added `.github/workflows/ci.yml`, `backend/apps/api/tests/phase10.test.ts` (full Brand-to-Creator happy path + FFmpeg transcoding + attribution click + verification settlement + `%PDF-1.4` download + UPI withdrawal + 2x `runSeed()` verification), `README.md` (architecture + state machine Mermaid diagrams, demo creds, `/r/:slug` `autocannon` load report: `2,706 req/s` avg, `p97.5=23ms`), and `DECISIONS.md`.
  - **Verification**: Full backend `pnpm build`, `pnpm typecheck`, and `pnpm test` (`35 / 35` Vitest tests across `14 / 14` files) passed with zero failures.
- [x] **Step 10.4 — Production Containerization, CORS/Cookie Readiness & Deploy Config** (`DONE` · `2026-12-31`)
  - **Goal**: Prepare complete stack (`Vercel` frontend + Docker Compose `api`, `worker`, `redis`, `mongodb`, `caddy`) with cross-origin cookie/proxy safety and demo controls.
  - **Tasks**: Created `backend/Dockerfile`, `backend/.dockerignore`, `frontend/.env.example`, `.github/workflows/deploy.yml`, updated `backend/docker-compose.yml` (`api` & `worker` services under `app` profile), enabled production `trust proxy` (`app.ts`) & conditional `SameSite=None; Secure` cookies (`jwt.ts`), and added `?download=1` PDF streaming fallback (`invoice.routes.ts`).
  - **Verification**: `docker compose -f backend/docker-compose.yml config -q` exited `0`; full backend (`build`, `typecheck`, `35` tests, `2x seed`) and frontend (`tsc --noEmit`, `lint`, `build`) verified cleanly.

---

## 4. Mapping Summary: Backend Phases → `FRONTEND_PRD.md` Screens

| Backend Phase(s) | Frontend Route(s) Unlocked |
| :--- | :--- |
| **Phase 2** (`Auth, Invites, RBAC`) | `/login`, `/brand/login`, `/creator/login`, `/brand/opening`, `/invite/[token]`, `/brand/settings/team` |
| **Phase 3** (`Wallet, Ledger, Invoices`) | `/brand/wallet`, `/`, Escrow Summary card on `/brand/campaigns/new` |
| **Phase 4** (`Campaigns, R2 Covers, Marketplace`) | `/brand/campaigns`, `/brand/campaigns/new`, `/creator/marketplace`, `/brand/campaigns/[id]` Analytics |
| **Phase 5** (`Applications & State Machine`) | `/creator/campaigns/[id]`, `/brand/campaigns/[id]` Applicants & Collaborations tabs |
| **Phase 6** (`Video Uploads, FFmpeg, Review`) | `/brand/collaborations/[collabId]/review`, `/creator/collaborations/[collabId]` Video/Notes panels |
| **Phase 7** (`Tracking Link & Redirect`) | `/creator/collaborations/[collabId]` Tracking Link, `/brand/campaigns/[id]` Clicks & ROI |
| **Phase 8** (`Verification, Settlement, PDF, Watchdog`) | `/creator/collaborations/[collabId]` Live Watchdog, `/creator/earnings` TDS PDFs, `/brand/wallet` Breach Resolution |
| **Phase 9** (`Socket.IO, Dashboards, Profile`) | `/brand/dashboard`, `/creator/dashboard`, `/creator/profile`, Brand Bell & Creator Frosted Notification Dropdown |
| **Phase 10** (`Seed, Wiring, Tests, Deploy`) | Complete end-to-end production website (`frontend/` + `apps/api` + `apps/worker` + `packages/shared`) |
