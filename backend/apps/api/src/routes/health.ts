import { Router } from "express";
import type { HealthCheckResponse, HealthDependencyState } from "@verve/shared";
import { pingMongo } from "../db/mongo";
import { pingRedis } from "../db/redis";

export interface HealthCheckerDeps {
  checkMongo?: () => Promise<HealthDependencyState>;
  checkRedis?: () => Promise<HealthDependencyState>;
}

/** Builds the /health router reporting live MongoDB and Redis status + latency. */
export function createHealthRouter(deps: HealthCheckerDeps = {}): Router {
  const router = Router();
  const checkMongo = deps.checkMongo ?? pingMongo;
  const checkRedis = deps.checkRedis ?? (() => pingRedis());

  router.get("/health", async (_req, res) => {
    const [mongo, redis] = await Promise.all([checkMongo(), checkRedis()]);
    const ok = mongo.status === "up" && redis.status === "up";

    const payload: HealthCheckResponse = {
      ok,
      status: ok ? "ok" : "degraded",
      service: "verve-api",
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      dependencies: {
        mongo,
        redis
      }
    };

    res.status(ok ? 200 : 503).json(payload);
  });

  return router;
}
