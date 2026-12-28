import { Queue } from "bullmq";
import IORedis from "ioredis";
import { logger } from "../config/logger";

export const MEDIA_QUEUE_NAME = "media";

export interface MediaJobData {
  collaborationId: string;
  version: number;
  rawKey: string;
  correlationId?: string;
}

export interface MediaQueueDispatcher {
  enqueueTranscode(data: MediaJobData): Promise<{ jobId: string }>;
  close(): Promise<void>;
}

/** Formats deterministic BullMQ job IDs so repeated `/complete` calls stay idempotent. */
export function buildMediaJobId(collaborationId: string, version: number): string {
  return `media-${collaborationId}-v${version}`;
}

/** Creates a BullMQ-backed dispatcher for the `media` transcoding queue. */
export function createBullMediaQueue(redisUrl: string): MediaQueueDispatcher {
  let connection: IORedis | null = null;
  let queue: Queue<MediaJobData> | null = null;

  const ensureQueue = () => {
    if (queue) return queue;
    connection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true
    });
    queue = new Queue<MediaJobData>(MEDIA_QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000
        },
        removeOnComplete: {
          age: 86_400
        },
        removeOnFail: false
      }
    });
    return queue;
  };

  return {
    async enqueueTranscode(data: MediaJobData): Promise<{ jobId: string }> {
      const q = ensureQueue();
      const jobId = buildMediaJobId(data.collaborationId, data.version);
      const job = await q.add("transcode-draft", data, { jobId });
      logger.info(
        { jobId: job.id ?? jobId, collaborationId: data.collaborationId, version: data.version },
        "Enqueued draft media transcoding job"
      );
      return { jobId: String(job.id ?? jobId) };
    },

    async close(): Promise<void> {
      if (queue) {
        await queue.close().catch(() => undefined);
        queue = null;
      }
      if (connection) {
        await connection.quit().catch(() => connection?.disconnect());
        connection = null;
      }
    }
  };
}
