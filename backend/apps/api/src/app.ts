import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import type { AppEnv } from "./config/env";
import { createLogger } from "./config/logger";
import { correlationIdMiddleware } from "./middleware/correlationId";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { createCampaignsRouter } from "./modules/campaigns/campaign.routes";
import { createCollaborationRouter } from "./modules/collaborations/collaboration.routes";
import { createInvoiceRouter, createOrgInvoicesRouter } from "./modules/invoices/invoice.routes";
import { createInviteRouter } from "./modules/invites/invite.routes";
import { createMarketplaceRouter } from "./modules/marketplace/marketplace.routes";
import { createOrgRouter } from "./modules/orgs/org.routes";
import { createOrgWalletRouter } from "./modules/wallet/wallet.routes";
import { createHealthRouter, type HealthCheckerDeps } from "./routes/health";

export interface CreateAppOptions {
  env: AppEnv;
  healthDeps?: HealthCheckerDeps;
}

/** Configures the Express application with security, CORS, structured logging, and routes. */
export function createApp({ env, healthDeps }: CreateAppOptions): Express {
  const app = express();
  const httpLogger = createLogger(env.NODE_ENV);

  app.disable("x-powered-by");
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
  app.use("/api/v1/auth", createAuthRouter(env));
  app.use("/api/v1/invites", createInviteRouter(env));
  app.use("/api/v1/orgs/:orgId/wallet", createOrgWalletRouter(env));
  app.use("/api/v1/orgs/:orgId/invoices", createOrgInvoicesRouter(env));
  app.use("/api/v1/orgs", createOrgRouter(env));
  app.use("/api/v1/campaigns", createCampaignsRouter(env));
  app.use("/api/v1/marketplace", createMarketplaceRouter(env));
  app.use("/api/v1/invoices", createInvoiceRouter(env));
  app.use("/api/v1", createCollaborationRouter(env));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
