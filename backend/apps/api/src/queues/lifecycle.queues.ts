import { Queue } from "bullmq";
import IORedis from "ioredis";
import { logger } from "../config/logger";

export const VERIFICATION_QUEUE_NAME = "verification";
export const SETTLEMENT_QUEUE_NAME = "settlement";
export const WATCHDOG_QUEUE_NAME = "watchdog";

export interface VerificationJobData {
  collaborationId: string;
  dayNumber: number;
  isConfirmCheck?: boolean;
  correlationId?: string;
}

export interface SettlementJobData {
  collaborationId: string;
  correlationId?: string;
}

export interface LifecycleQueueDispatcher {
  enqueueVerification(
    data: VerificationJobData,
    delayMs: number
  ): Promise<{ jobId: string }>;
  cancelPendingVerifications(collaborationId: string): Promise<void>;
  enqueueSettlement(data: SettlementJobData): Promise<{ jobId: string }>;
  close(): Promise<void>;
}

/** Formats BullMQ-safe deterministic IDs (no colons, unique per collaboration & day). */
export function buildVerifyJobId(
  collaborationId: string,
  dayNumber: number,
  isConfirmCheck = false
): string {
  return isConfirmCheck
    ? `verify-confirm-${collaborationId}-day${dayNumber}`
    : `verify-${collaborationId}-day${dayNumber}`;
}

export function buildSettlementJobId(collaborationId: string): string {
  return `settle-${collaborationId}`;
}

/** Creates BullMQ queues for `verification` and `settlement` pipelines. */
export function createBullLifecycleQueues(redisUrl: string): LifecycleQueueDispatcher {
  let connection: IORedis | null = null;
  let verifyQueue: Queue<VerificationJobData> | null = null;
  let settleQueue: Queue<SettlementJobData> | null = null;

  const ensureConnection = () => {
    if (!connection) {
      connection = new IORedis(redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: true
      });
    }
    return connection;
  };

  const getVerifyQueue = () => {
    if (!verifyQueue) {
      verifyQueue = new Queue<VerificationJobData>(VERIFICATION_QUEUE_NAME, {
        connection: ensureConnection(),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: { age: 86_400 },
          removeOnFail: false
        }
      });
    }
    return verifyQueue;
  };

  const getSettleQueue = () => {
    if (!settleQueue) {
      settleQueue = new Queue<SettlementJobData>(SETTLEMENT_QUEUE_NAME, {
        connection: ensureConnection(),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: { age: 86_400 },
          removeOnFail: false
        }
      });
    }
    return settleQueue;
  };

  return {
    async enqueueVerification(data, delayMs) {
      const q = getVerifyQueue();
      const jobId = buildVerifyJobId(
        data.collaborationId,
        data.dayNumber,
        Boolean(data.isConfirmCheck)
      );
      const job = await q.add("verify-live-post", data, {
        jobId,
        delay: Math.max(0, delayMs)
      });
      logger.info(
        { jobId: job.id ?? jobId, collaborationId: data.collaborationId, dayNumber: data.dayNumber, delayMs },
        "Enqueued verification job"
      );
      return { jobId: String(job.id ?? jobId) };
    },

    async cancelPendingVerifications(collaborationId) {
      const q = getVerifyQueue();
      const delayed = await q.getDelayed(0, 200);
      await Promise.all(
        delayed
          .filter((j) => j.data?.collaborationId === collaborationId)
          .map((j) => j.remove().catch(() => undefined))
      );
    },

    async enqueueSettlement(data) {
      const q = getSettleQueue();
      const jobId = buildSettlementJobId(data.collaborationId);
      const job = await q.add("settle-collaboration", data, { jobId });
      logger.info(
        { jobId: job.id ?? jobId, collaborationId: data.collaborationId },
        "Enqueued settlement job"
      );
      return { jobId: String(job.id ?? jobId) };
    },

    async close() {
      await verifyQueue?.close().catch(() => undefined);
      await settleQueue?.close().catch(() => undefined);
      verifyQueue = null;
      settleQueue = null;
      if (connection) {
        await connection.quit().catch(() => connection?.disconnect());
        connection = null;
      }
    }
  };
}
