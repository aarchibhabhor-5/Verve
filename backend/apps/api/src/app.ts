import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import type { AppEnv } from "./config/env";
import { createLogger } from "./config/logger";
import { getRedis } from "./db/redis";
import { createR2Service, type R2Service } from "./integrations/r2";
import { correlationIdMiddleware } from "./middleware/correlationId";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import {
  createRedirectRouter,
  createTrackingLinkRouter
} from "./modules/attribution/attribution.routes";
import {
  createRedisAttributionStore,
  type AttributionCacheStore
} from "./modules/attribution/attribution.store";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { createCampaignsRouter } from "./modules/campaigns/campaign.routes";
import { createCollaborationRouter } from "./modules/collaborations/collaboration.routes";
import { createCreatorRouter } from "./modules/creators/creator.routes";
import { createDashboardRouter } from "./modules/dashboards/dashboard.routes";
import { createDraftRouter } from "./modules/drafts/draft.routes";
import {
  createCreatorPayoutsRouter,
  createInvoiceRouter,
  createOrgInvoicesRouter
} from "./modules/invoices/invoice.routes";
import { createInviteRouter } from "./modules/invites/invite.routes";
import { createMarketplaceRouter } from "./modules/marketplace/marketplace.routes";
import { createNotificationsRouter } from "./modules/notifications/notification.routes";
import { createOrgRouter } from "./modules/orgs/org.routes";
import type { ProviderRegistry } from "./modules/verification/providers";
import {
  createPublicDemoPostRouter,
  createVerificationRouter
} from "./modules/verification/verification.routes";
import { createOrgWalletRouter } from "./modules/wallet/wallet.routes";
import {
  createBullLifecycleQueues,
  type LifecycleQueueDispatcher
} from "./queues/lifecycle.queues";
import { createBullMediaQueue, type MediaQueueDispatcher } from "./queues/media.queue";
import { createHealthRouter, type HealthCheckerDeps } from "./routes/health";

export interface CreateAppOptions {
  env: AppEnv;
  healthDeps?: HealthCheckerDeps;
  r2Service?: R2Service;
  mediaQueue?: MediaQueueDispatcher;
  attributionStore?: AttributionCacheStore;
  redirectRateThresholdPerMin?: number;
  lifecycleQueues?: LifecycleQueueDispatcher;
  postProviders?: ProviderRegistry;
}

/** Configures the Express application with security, CORS, structured logging, and routes. */
export function createApp({
  env,
  healthDeps,
  r2Service,
  mediaQueue,
  attributionStore,
  redirectRateThresholdPerMin,
  lifecycleQueues,
  postProviders
}: CreateAppOptions): Express {
  const app = express();
  const httpLogger = createLogger(env.NODE_ENV);
  const resolvedR2 = r2Service ?? createR2Service(env);
  const resolvedMediaQueue = mediaQueue ?? createBullMediaQueue(env.REDIS_URL);
  const resolvedAttributionStore =
    attributionStore ?? createRedisAttributionStore(getRedis);
  const resolvedLifecycleQueues =
    lifecycleQueues ?? createBullLifecycleQueues(env.REDIS_URL);

  app.disable("x-powered-by");
  if (env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }

  // Mount public redirects BEFORE heavy middleware for sub-25ms cached redirect latency
  app.use(
    createRedirectRouter({
      store: resolvedAttributionStore,
      rateThresholdPerMin: redirectRateThresholdPerMin,
      deferClickRecording: env.NODE_ENV !== "test"
    })
  );

  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true
    })
  );
  app.use(correlationIdMiddleware);
  app.use(
    pinoHttp({
      logger: httpLogger,
      genReqId: (req) => (req as express.Request).correlationId ?? "unknown",
      autoLogging: {
        ignore: (req) => req.url === "/health" && env.NODE_ENV === "test"
      }
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));

  app.use(createHealthRouter(healthDeps));
  app.use(createPublicDemoPostRouter(env));
  app.use("/api/v1/auth", createAuthRouter(env));
  app.use("/api/v1/invites", createInviteRouter(env));
  app.use("/api/v1/orgs/:orgId/wallet", createOrgWalletRouter(env));
  app.use("/api/v1/orgs/:orgId/invoices", createOrgInvoicesRouter(env));
  app.use("/api/v1/orgs", createOrgRouter(env));
  app.use("/api/v1/campaigns", createCampaignsRouter(env));
  app.use("/api/v1/marketplace", createMarketplaceRouter(env));
  app.use("/api/v1/invoices", createInvoiceRouter(env, resolvedR2));
  app.use("/api/v1/creator/payouts", createCreatorPayoutsRouter(env));
  app.use("/api/v1/creators", createCreatorRouter(env, resolvedR2));
  app.use("/api/v1/notifications", createNotificationsRouter(env));
  app.use("/api/v1", createDashboardRouter(env));
  app.use("/api/v1", createDraftRouter({ env, r2: resolvedR2, mediaQueue: resolvedMediaQueue }));
  app.use("/api/v1", createTrackingLinkRouter({ env, store: resolvedAttributionStore }));
  app.use(
    "/api/v1",
    createVerificationRouter({
      env,
      lifecycleQueues: resolvedLifecycleQueues,
      providers: postProviders,
      r2: resolvedR2,
      attributionStore: resolvedAttributionStore
    })
  );
  app.use("/api/v1", createCollaborationRouter(env));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
