import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";
import type { R2Service } from "../integrations/r2";
import type { AttributionCacheStore } from "../modules/attribution/attribution.store";
import { processSettlementJob } from "../modules/settlement/settlement.service";
import {
  SETTLEMENT_QUEUE_NAME,
  type SettlementJobData
} from "../queues/lifecycle.queues";

export function startSettlementWorker(params: {
  env: AppEnv;
  r2: R2Service;
  attributionStore: AttributionCacheStore;
}) {
  const connection = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });

  const worker = new Worker<SettlementJobData>(
    SETTLEMENT_QUEUE_NAME,
    async (job: Job<SettlementJobData>) => {
      return processSettlementJob(job.data.collaborationId, {
        env: params.env,
        r2: params.r2,
        attributionStore: params.attributionStore,
        throwOnPdfFailure: true
      });
    },
    {
      connection,
      concurrency: 3
    }
  );

  worker.on("failed", (job, err) => {
    logger.error(
      { jobId: job?.id, attemptsMade: job?.attemptsMade, err },
      "BullMQ settlement job failed"
    );
  });

  return {
    worker,
    async close() {
      await worker.close();
      await connection.quit().catch(() => connection.disconnect());
    }
  };
}
