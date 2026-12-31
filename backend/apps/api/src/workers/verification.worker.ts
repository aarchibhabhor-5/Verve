import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";
import {
  VERIFICATION_QUEUE_NAME,
  type LifecycleQueueDispatcher,
  type VerificationJobData
} from "../queues/lifecycle.queues";
import type { ProviderRegistry } from "../modules/verification/providers";
import { processVerificationJob } from "../modules/verification/verification.service";

export function startVerificationWorker(params: {
  env: AppEnv;
  lifecycleQueues: LifecycleQueueDispatcher;
  providers?: ProviderRegistry;
}) {
  const connection = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });

  const worker = new Worker<VerificationJobData>(
    VERIFICATION_QUEUE_NAME,
    async (job: Job<VerificationJobData>) => {
      return processVerificationJob(job.data, {
        env: params.env,
        lifecycleQueues: params.lifecycleQueues,
        providers: params.providers
      });
    },
    {
      connection,
      concurrency: 5
    }
  );

  worker.on("failed", (job, err) => {
    logger.error(
      { jobId: job?.id, attemptsMade: job?.attemptsMade, err },
      "BullMQ verification job failed"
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
