import { loadEnv } from "./config/env";
import { logger } from "./config/logger";
import { connectMongo, disconnectMongo } from "./db/mongo";
import { connectRedis, disconnectRedis } from "./db/redis";
import { createR2Service } from "./integrations/r2";
import { startMediaWorker } from "./workers/media.worker";

async function startWorkers(): Promise<void> {
  const env = loadEnv();

  await connectMongo(env.MONGODB_URI);
  await connectRedis(env.REDIS_URL);

  const r2 = createR2Service(env);
  const mediaWorkerHandle = startMediaWorker({ env, r2 });

  logger.info(
    {
      verifyIntervalMs: env.VERIFY_INTERVAL_MS,
      watchdogIntervalMs: env.WATCHDOG_INTERVAL_MS,
      demoMode: env.DEMO_MODE
    },
    "Verve worker process booted (BullMQ media worker active)"
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down Verve worker process gracefully");

    await mediaWorkerHandle.close();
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
