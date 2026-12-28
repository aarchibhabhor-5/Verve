import { loadEnv } from "./config/env";
import { logger } from "./config/logger";
import { connectMongo, disconnectMongo } from "./db/mongo";
import { connectRedis, disconnectRedis } from "./db/redis";

async function startWorkers(): Promise<void> {
  const env = loadEnv();

  await connectMongo(env.MONGODB_URI);
  await connectRedis(env.REDIS_URL);

  logger.info(
    {
      verifyIntervalMs: env.VERIFY_INTERVAL_MS,
      watchdogIntervalMs: env.WATCHDOG_INTERVAL_MS,
      demoMode: env.DEMO_MODE
    },
    "Verve worker process booted (Phase 0 skeleton — pipeline workers register in Phases 6-8)"
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down Verve worker process gracefully");

    await disconnectRedis();
    await disconnectMongo();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startWorkers().catch((err) => {
  logger.error({ err }, "Failed to start Verve worker process");
  process.exit(1);
});
