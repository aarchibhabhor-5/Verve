import type Redis from "ioredis";
import { logger } from "../../config/logger";

export interface SlugCacheEntry {
  collaborationId: string;
  campaignId: string;
  targetUrl: string;
  redirectUrl?: string;
}

export interface QueuedClickEvent {
  collaborationId: string;
  campaignId: string;
  slug: string;
  ts: string;
  deviceType: string;
  os: string;
  browser: string;
  referrer: string;
  visitorHash: string;
  isUnique: boolean;
  isBot: boolean;
}

export interface AttributionCacheStore {
  getSlug(slug: string): Promise<SlugCacheEntry | null>;
  setSlug(slug: string, entry: SlugCacheEntry, ttlSec: number): Promise<void>;
  setUniqueVisitorNx(
    collaborationId: string,
    visitorHash: string,
    ttlSec: number
  ): Promise<boolean>;
  incrementRateBucket(
    collaborationId: string,
    visitorHash: string,
    windowSec: number
  ): Promise<number>;
  recordClickStats(
    collaborationId: string,
    flags: { isUnique: boolean; isBot: boolean },
    event: QueuedClickEvent
  ): Promise<void>;
  popClickBatch(maxCount: number): Promise<QueuedClickEvent[]>;
  getClickCounters(
    collaborationId: string
  ): Promise<{ total: number; unique: number; bot: number }>;
}

const SLUG_PREFIX = "slug:";
const CLICKS_HASH_PREFIX = "clicks:";
const UNIQ_PREFIX = "uniq:";
const RATE_PREFIX = "rate:";
const CLICKS_QUEUE_KEY = "clicks:queue";

/**
 * Production Redis-backed store for sub-25ms slug lookups, unique visitor tracking,
 * counters, and buffered click queues. Fails open/gracefully if Redis is disconnected.
 */
export function createRedisAttributionStore(
  getClient: () => Redis | null
): AttributionCacheStore {
  const readyClient = (): Redis | null => {
    const client = getClient();
    if (!client || client.status !== "ready") return null;
    return client;
  };

  return {
    async getSlug(slug) {
      const client = readyClient();
      if (!client) return null;
      try {
        const raw = await client.get(`${SLUG_PREFIX}${slug}`);
        if (!raw) return null;
        return JSON.parse(raw) as SlugCacheEntry;
      } catch (err) {
        logger.warn({ err, slug }, "Redis slug cache read failed; falling back to MongoDB");
        return null;
      }
    },

    async setSlug(slug, entry, ttlSec) {
      const client = readyClient();
      if (!client) return;
      try {
        await client.set(`${SLUG_PREFIX}${slug}`, JSON.stringify(entry), "EX", ttlSec);
      } catch (err) {
        logger.warn({ err, slug }, "Redis slug cache write failed");
      }
    },

    async setUniqueVisitorNx(collaborationId, visitorHash, ttlSec) {
      const client = readyClient();
      if (!client) return false;
      try {
        const reply = await client.set(
          `${UNIQ_PREFIX}${collaborationId}:${visitorHash}`,
          "1",
          "EX",
          ttlSec,
          "NX"
        );
        return reply === "OK";
      } catch (err) {
        logger.warn({ err, collaborationId }, "Redis SET NX unique check failed");
        return false;
      }
    },

    async incrementRateBucket(collaborationId, visitorHash, windowSec) {
      const client = readyClient();
      if (!client) return 1;
      try {
        const key = `${RATE_PREFIX}${collaborationId}:${visitorHash}`;
        const count = await client.incr(key);
        if (count === 1) {
          await client.expire(key, windowSec);
        }
        return count;
      } catch {
        return 1;
      }
    },

    async recordClickStats(collaborationId, flags, event) {
      const client = readyClient();
      if (!client) return;
      try {
        const pipeline = client.pipeline();
        const hashKey = `${CLICKS_HASH_PREFIX}${collaborationId}`;
        pipeline.hincrby(hashKey, "total", 1);
        if (flags.isBot) {
          pipeline.hincrby(hashKey, "bot", 1);
        } else if (flags.isUnique) {
          pipeline.hincrby(hashKey, "unique", 1);
        }
        pipeline.rpush(CLICKS_QUEUE_KEY, JSON.stringify(event));
        await pipeline.exec();
      } catch (err) {
        logger.warn({ err, collaborationId }, "Redis click pipeline failed safely");
      }
    },

    async popClickBatch(maxCount) {
      const client = readyClient();
      if (!client || maxCount <= 0) return [];
      try {
        const rawItems = await client.lpop(CLICKS_QUEUE_KEY, maxCount);
        if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
        const parsed: QueuedClickEvent[] = [];
        for (const item of rawItems) {
          try {
            parsed.push(JSON.parse(item) as QueuedClickEvent);
          } catch {
            // Skip malformed queue entries cleanly
          }
        }
        return parsed;
      } catch (err) {
        logger.warn({ err }, "Redis click queue LPOP failed");
        return [];
      }
    },

    async getClickCounters(collaborationId) {
      const client = readyClient();
      if (!client) return { total: 0, unique: 0, bot: 0 };
      try {
        const raw = await client.hgetall(`${CLICKS_HASH_PREFIX}${collaborationId}`);
        return {
          total: Number(raw.total ?? 0),
          unique: Number(raw.unique ?? 0),
          bot: Number(raw.bot ?? 0)
        };
      } catch {
        return { total: 0, unique: 0, bot: 0 };
      }
    }
  };
}

/**
 * In-memory cache & counter store matching Redis semantics cleanly for local testing
 * and deterministic benchmarks when no live Redis daemon is running.
 */
export function createInMemoryAttributionStore(): AttributionCacheStore {
  const slugCache = new Map<string, { entry: SlugCacheEntry; expiresAt: number }>();
  const uniqSet = new Map<string, number>();
  const rateBuckets = new Map<string, { count: number; expiresAt: number }>();
  const clickHashes = new Map<string, { total: number; unique: number; bot: number }>();
  const clickQueue: string[] = [];

  return {
    async getSlug(slug) {
      const hit = slugCache.get(slug);
      if (!hit) return null;
      if (Date.now() > hit.expiresAt) {
        slugCache.delete(slug);
        return null;
      }
      return hit.entry;
    },

    async setSlug(slug, entry, ttlSec) {
      slugCache.set(slug, { entry, expiresAt: Date.now() + ttlSec * 1000 });
    },

    async setUniqueVisitorNx(collaborationId, visitorHash, ttlSec) {
      const key = `${collaborationId}:${visitorHash}`;
      const existingExp = uniqSet.get(key);
      if (existingExp && Date.now() <= existingExp) {
        return false;
      }
      uniqSet.set(key, Date.now() + ttlSec * 1000);
      return true;
    },

    async incrementRateBucket(collaborationId, visitorHash, windowSec) {
      const key = `${collaborationId}:${visitorHash}`;
      const now = Date.now();
      const existing = rateBuckets.get(key);
      if (!existing || now > existing.expiresAt) {
        rateBuckets.set(key, { count: 1, expiresAt: now + windowSec * 1000 });
        return 1;
      }
      existing.count += 1;
      return existing.count;
    },

    async recordClickStats(collaborationId, flags, event) {
      const counters = clickHashes.get(collaborationId) ?? { total: 0, unique: 0, bot: 0 };
      counters.total += 1;
      if (flags.isBot) {
        counters.bot += 1;
      } else if (flags.isUnique) {
        counters.unique += 1;
      }
      clickHashes.set(collaborationId, counters);
      clickQueue.push(JSON.stringify(event));
    },

    async popClickBatch(maxCount) {
      const chunk = clickQueue.splice(0, maxCount);
      return chunk.map((raw) => JSON.parse(raw) as QueuedClickEvent);
    },

    async getClickCounters(collaborationId) {
      return { ...(clickHashes.get(collaborationId) ?? { total: 0, unique: 0, bot: 0 }) };
    }
  };
}
