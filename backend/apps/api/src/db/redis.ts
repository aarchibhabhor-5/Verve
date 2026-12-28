import Redis from "ioredis";
import type { HealthDependencyState } from "@verve/shared";
import { logger } from "../config/logger";

let redisClient: Redis | null = null;

/** Initializes the singleton ioredis connection (BullMQ-compatible retry/null request limit). */
export function createRedisClient(url: string): Redis {
  if (redisClient) return redisClient;

  const client = new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
      return Math.min(times * 200, 3000);
    }
  });

  client.on("error", (err) => {
    logger.error({ err }, "Redis client error");
  });

  client.on("ready", () => {
    logger.info("Connected to Redis");
  });

  redisClient = client;
  return client;
}

export async function connectRedis(url: string): Promise<Redis> {
  const client = createRedisClient(url);
  if (client.status === "wait") {
    await client.connect();
  }
  return client;
}

export function getRedis(): Redis | null {
  return redisClient;
}

/** Gracefully closes the active Redis connection on shutdown. */
export async function disconnectRedis(): Promise<void> {
  if (!redisClient) return;
  const target = redisClient;
  redisClient = null;
  try {
    await target.quit();
  } catch {
    target.disconnect();
  }
  logger.info("Redis disconnected gracefully");
}

/** Executes a bounded PING against Redis to report status and latency for /health. */
export async function pingRedis(client: Redis | null = redisClient): Promise<HealthDependencyState> {
  if (!client || client.status !== "ready") {
    return { status: "down", detail: "Redis not connected" };
  }

  const startedAt = Date.now();
  try {
    const reply = await Promise.race([
      client.ping(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Redis ping timeout")), 2000)
      )
    ]);

    if (reply !== "PONG") {
      return { status: "down", detail: `Unexpected Redis reply: ${reply}` };
    }
    return { status: "up", latencyMs: Date.now() - startedAt };
  } catch (err) {
    return {
      status: "down",
      detail: err instanceof Error ? err.message : "Redis ping failed"
    };
  }
}
