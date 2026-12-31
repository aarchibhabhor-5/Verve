# Verve Architecture Decision Record (DECISIONS.md)

This document captures the load-bearing architectural decisions and engineering trade-offs behind Verve (`frontend/` + `backend/`).

## 1. Integer Paise Financial Accounting
- **Decision**: Store and compute every currency amount (`walletBalance`, `lockedBalance`, `payoutPerCreator`, `cpcRate`, `baseAmount`, `clickBonusAmount`, `tdsAmount`, `netAmount`) strictly as integer **paise** (`1 INR = 100 paise`), validated with `Number.isInteger` at Mongoose schema level and Zod `PositiveIntPaise` / `NonNegativeIntPaise` schemas.
- **Why**: Eliminates floating-point rounding drift (`0.1 + 0.2`) across escrow locks, capped CPC affiliate click payouts, 10% Section 194J TDS withholding, and excess-reserve refunds.

## 2. Single Authorized State Machine Gateway
- **Decision**: Only `transitionCollaboration()` inside `backend/apps/api/src/modules/collaborations/collaboration.service.ts` may mutate `Collaboration.status`, always validating transitions against `ALLOWED_TRANSITIONS` in `@verve/shared` and appending to `auditTrail`.
- **Why**: Prevents out-of-order transitions (`APPLIED -> COMPLETED` or withdrawing a `LOCKED` invoice), enforces optimistic concurrency (`expectedFromStatus`), and emits matching notifications cleanly.

## 3. Atomic Multi-Step Escrow Locking with Compensation Fallback
- **Decision**: Execute `Campaign` slot reservation + `Collaboration` transition + `Organization` balance move (`walletBalance -= lock`, `lockedBalance += lock`) + `Invoice(LOCKED)` inside `runWithOptionalTransaction()`. When MongoDB runs standalone (without replica set), run conditional `$gte`/`$expr` atomic guards with explicit compensation rollback on failure.
- **Why**: Supports both production MongoDB Atlas replica-set ACID transactions AND zero-config local single-node MongoDB developer setups without compromising double-spend prevention.

## 4. Sub-25ms Redirect Hot Path (`/r/:slug` & `/c/:slug`)
- **Decision**: Mount the redirect router **before** JSON body parsers, cookie parsers, auth middleware, and CORS/helmet overhead, backed by a Redis/in-memory read-through slug cache (`TTL 1h`), `SET NX` 24-hour unique visitor dedupe, `INCR` 60-second velocity rate-limiting, and `RPUSH` batched MongoDB flush (`flushClickQueueBatch` every 15s / 500 items).
- **Why**: Guarantees `< 25 ms` p95 redirect latency (`2,706 req/s`, `p97.5 = 23 ms` measured via `autocannon`) so real user ad clicks never stall waiting on MongoDB writes.

## 5. Independent Sec 194J PDF Archiving
- **Decision**: `processSettlementJob` first unlocks escrow, transitions collaboration to `COMPLETED`, sets `Invoice.status = "UNLOCKED"`, increments `CreatorProfile.stats.completed`, and **then** generates & archives the PDF via `pdfkit` (`%PDF-1.4`) outside transaction rollback scope (`throwOnPdfFailure: false`). Also supports direct authenticated stream fallback (`?download=1`) when external R2 object storage isn't configured locally.
- **Why**: A transient S3/R2 network timeout must never prevent a creator's earned escrow payout from unlocking; failed PDF archives can retry idempotently without double-releasing funds.

## 6. Dual-Mode Storage & Verification (`DEMO_MODE=true` + YouTube Data API v3)
- **Decision**: Support live **YouTube Data API v3** snippet/privacy audits (`30s` response cache + quota/429 transient backoff) alongside deterministic built-in **`/demo-post/:id` Demo Posts** + `verify-now` endpoints.
- **Why**: Allows complete 5-minute end-to-end demonstrations of normal verification completion, deleted post `404` two-step breach confirmation, and manual breach resolution without requiring paid API quotas or third-party social approvals during evaluation.
