import { loadEnv } from "./config/env";
import { logger } from "./config/logger";
import { connectMongo, disconnectMongo } from "./db/mongo";
import { connectRedis, disconnectRedis, getRedis } from "./db/redis";
import { createR2Service } from "./integrations/r2";
import { createRedisAttributionStore } from "./modules/attribution/attribution.store";
import { createDefaultProviderRegistry } from "./modules/verification/providers";
import { createBullLifecycleQueues } from "./queues/lifecycle.queues";
import { startClickFlusherWorker } from "./workers/clickFlusher.worker";
import { startMediaWorker } from "./workers/media.worker";
import { startSettlementWorker } from "./workers/settlement.worker";
import { startVerificationWorker } from "./workers/verification.worker";
import { startWatchdogWorker } from "./workers/watchdog.worker";

async function startWorkers(): Promise<void> {
  const env = loadEnv();

  await connectMongo(env.MONGODB_URI);
  await connectRedis(env.REDIS_URL);

  const r2 = createR2Service(env);
  const attributionStore = createRedisAttributionStore(getRedis);
  const lifecycleQueues = createBullLifecycleQueues(env.REDIS_URL);
  const providers = createDefaultProviderRegistry(env);

  const mediaWorkerHandle = startMediaWorker({ env, r2 });
  const clickFlusherHandle = startClickFlusherWorker({ env, store: attributionStore });
  const verificationWorkerHandle = startVerificationWorker({
    env,
    lifecycleQueues,
    providers
  });
  const settlementWorkerHandle = startSettlementWorker({
    env,
    r2,
    attributionStore
  });
  const watchdogWorkerHandle = startWatchdogWorker({ env });

  logger.info(
    {
      verifyIntervalMs: env.VERIFY_INTERVAL_MS,
      verifyConfirmDelayMs: env.VERIFY_CONFIRM_DELAY_MS,
      watchdogIntervalMs: env.WATCHDOG_INTERVAL_MS,
      demoMode: env.DEMO_MODE
    },
    "Verve worker process booted (media, click-flusher, verification, settlement & watchdog active)"
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down Verve worker process gracefully");

    await watchdogWorkerHandle.close();
    await settlementWorkerHandle.close();
    await verificationWorkerHandle.close();
    await clickFlusherHandle.close();
    await mediaWorkerHandle.close();
    await lifecycleQueues.close();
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
