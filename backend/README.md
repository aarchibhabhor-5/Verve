# Verve Backend

Phases 0–4 workspace inside `d:\Verve\backend` matching [`BACKEND_PRD.md`](../BACKEND_PRD.md).

## Workspace Layout

- `packages/shared` — Domain enums, `ALLOWED_TRANSITIONS` collaboration state machine, integer paise & Sec 194J math helpers, and Zod schemas.
- `apps/api` — Express API (`src/server.ts`), BullMQ worker bootstrap (`src/worker.ts`), strict Zod config (`src/config/env.ts`), MongoDB & Redis connections (`src/db/*`), 10 Mongoose schemas & indexes (`src/models/*`), Cloudflare R2 S3 presigner (`src/integrations/r2.ts`), Auth (`src/modules/auth`), Invites (`src/modules/invites`), Orgs (`src/modules/orgs`), Atomic Escrow Wallet (`src/modules/wallet`), Invoices (`src/modules/invoices`), Campaigns & Analytics (`src/modules/campaigns`), Creator Marketplace (`src/modules/marketplace`), rate limiters, and `/health`.
- `docker-compose.yml` & `Caddyfile` — Local Redis (AOF enabled), MongoDB 7, and reverse proxy configuration.

## Commands

```bash
pnpm install
copy .env.example .env
docker compose up -d redis mongodb

pnpm dev          # API server on :4000
pnpm dev:worker   # Worker process bootstrap
pnpm typecheck    # Strict TypeScript check across all packages
pnpm build        # Compile packages & API
pnpm test         # Run Vitest unit & Supertest suites
```
