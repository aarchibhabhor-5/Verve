import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";
import { flushClickQueueBatch } from "../modules/attribution/attribution.service";
import type { AttributionCacheStore } from "../modules/attribution/attribution.store";

export const CLICK_FLUSHER_QUEUE_NAME = "click-flusher";

export function startClickFlusherWorker(params: {
  env: AppEnv;
  store: AttributionCacheStore;
  intervalMs?: number;
}) {
  const intervalMs = params.intervalMs ?? 10_000;
  const queueConn = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });
  const workerConn = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });

  const queue = new Queue(CLICK_FLUSHER_QUEUE_NAME, {
    connection: queueConn,
    defaultJobOptions: {
      removeOnComplete: { age: 3600 },
      removeOnFail: false
    }
  });

  const worker = new Worker(
    CLICK_FLUSHER_QUEUE_NAME,
    async () => {
      const result = await flushClickQueueBatch({
        store: params.store,
        batchSize: 500
      });
      if (result.flushed > 0) {
        logger.info(result, "Flushed click events batch to MongoDB");
      }
      return result;
    },
    {
      connection: workerConn,
      concurrency: 1
    }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Click flusher worker failed");
  });

  void queue
    .upsertJobScheduler(
      "flush-clicks-interval",
      { every: intervalMs },
      { name: "flush-clicks" }
    )
    .catch((err) => {
      logger.error({ err }, "Failed registering click flusher schedule");
    });

  return {
    queue,
    worker,
    async close() {
      await worker.close().catch(() => undefined);
      await queue.close().catch(() => undefined);
      await workerConn.quit().catch(() => workerConn.disconnect());
      await queueConn.quit().catch(() => queueConn.disconnect());
    }
  };
}
