import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import type { AppEnv } from "./config/env";
import { createLogger } from "./config/logger";
import { correlationIdMiddleware } from "./middleware/correlationId";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
