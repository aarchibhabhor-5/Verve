import crypto from "crypto";
import { Types } from "mongoose";
import { COLLABORATION_STATUSES, type CollaborationStatus } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { logger } from "../../config/logger";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import { CampaignModel, ClickEventModel, CollaborationModel, ConversionEventModel } from "../../models";
import { assertObjectId } from "../../utils/http";
import type { AttributionCacheStore, SlugCacheEntry } from "./attribution.store";

const TRACKING_ALLOWED_STATUSES: ReadonlySet<CollaborationStatus> = new Set(
  COLLABORATION_STATUSES.filter(
    (s) =>
      s === "ACCEPTED" ||
      s === "DRAFT_SUBMITTED" ||
      s === "CHANGES_REQUESTED" ||
      s === "APPROVED_TO_POST" ||
      s === "LIVE_MONITORING" ||
      s === "COMPLETED"
  )
);

const SLUG_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const SLUG_CACHE_TTL_SEC = 3600;
const UNIQUE_VISITOR_TTL_SEC = 86_400;
const BOT_RATE_WINDOW_SEC = 60;
const DEFAULT_BOT_RATE_THRESHOLD = 60;

let cachedDaySaltDate = "";
let cachedDaySaltExpiresAt = 0;

function getUtcDaySalt(): string {
  const now = Date.now();
  if (now >= cachedDaySaltExpiresAt) {
    cachedDaySaltDate = new Date(now).toISOString().slice(0, 10);
    cachedDaySaltExpiresAt = now + 30_000;
  }
  return cachedDaySaltDate;
}

const BOT_UA_PATTERN =
  /(bot\b|crawler|spider|crawling|headlesschrome|phantomjs|slurp|mediapartners|facebookexternalhit|twitterbot|whatsapp|telegrambot|slackbot|discordbot|linkedinbot|pinterestbot|curl\/|wget\/|python-requests|go-http-client|axios\/|postmanruntime|scrapy)/i;

function generateRandomSlug(length = 8): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SLUG_ALPHABET[crypto.randomInt(0, SLUG_ALPHABET.length)];
  }
  return out;
}

export function buildUtmRedirectUrl(
  targetUrl: string,
  campaignId: string,
  slug: string
): string {
  const parsed = new URL(targetUrl);
  parsed.searchParams.set("utm_source", "verve");
  parsed.searchParams.set("utm_medium", "influencer");
  parsed.searchParams.set("utm_campaign", campaignId);
  parsed.searchParams.set("utm_content", slug);
  return parsed.toString();
}

export function parseUserAgentFast(uaRaw: string): {
  deviceType: string;
  os: string;
  browser: string;
  isBotUa: boolean;
} {
  const ua = uaRaw || "";
  const isBotUa = BOT_UA_PATTERN.test(ua);
  if (isBotUa) {
    return { deviceType: "bot", os: "bot", browser: "bot", isBotUa: true };
  }

  let deviceType = "desktop";
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    deviceType = "tablet";
  } else if (/iphone|ipod|android.*mobile|windows phone|mobile/i.test(ua)) {
    deviceType = "mobile";
  } else if (!ua) {
    deviceType = "unknown";
  }

  let os = "unknown";
  if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "unknown";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = "Safari";

  return { deviceType, os, browser, isBotUa: false };
}

function buildTrackingLinkResponse(params: {
  slug: string;
  campaignId: string;
  targetUrl: string;
  shortLinkBaseUrl: string;
  alreadyExisted: boolean;
}) {
  const baseUrl = params.shortLinkBaseUrl.replace(/\/+$/, "");
  return {
    slug: params.slug,
    shortUrl: `${baseUrl}/c/${params.slug}`,
    utmUrl: buildUtmRedirectUrl(params.targetUrl, params.campaignId, params.slug),
    alreadyExisted: params.alreadyExisted
  };
}

/** Step 7.1: Idempotently creates or returns an 8-char attribution slug for an accepted collaboration. */
export async function generateTrackingLink(params: {
  collabIdRaw: string;
  auth: AuthenticatedContext;
  env: AppEnv;
  store: AttributionCacheStore;
}) {
  if (params.auth.accountType !== "CREATOR") {
    throw new AppError(403, "FORBIDDEN", "Only Creator accounts may generate tracking links");
  }

  const collabId = assertObjectId(params.collabIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }
  if (collab.creatorId.toString() !== params.auth.userId) {
    throw new AppError(403, "FORBIDDEN", "You do not own this collaboration");
  }
  if (!TRACKING_ALLOWED_STATUSES.has(collab.status)) {
    throw new AppError(
      409,
      "INVALID_COLLABORATION_STATE",
      `Tracking link cannot be generated when collaboration is in status ${collab.status}`
    );
  }

  const campaign = await CampaignModel.findById(collab.campaignId).select("targetUrl");
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
  }

  let slug = collab.trackingSlug;
  let alreadyExisted = Boolean(slug);

  if (!slug) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = generateRandomSlug(8);
      try {
        const updated = await CollaborationModel.findOneAndUpdate(
          {
            _id: collab._id,
            $or: [
              { trackingSlug: { $exists: false } },
              { trackingSlug: null },
              { trackingSlug: "" }
            ]
          },
          { $set: { trackingSlug: candidate } },
          { new: true }
        );

        if (updated?.trackingSlug) {
          slug = updated.trackingSlug;
          alreadyExisted = false;
          break;
        }

        // Another concurrent request created the slug first -> return idempotently
        const latest = await CollaborationModel.findById(collab._id).select("trackingSlug");
        if (latest?.trackingSlug) {
          slug = latest.trackingSlug;
          alreadyExisted = true;
          break;
        }
      } catch (err) {
        if ((err as { code?: number }).code === 11000) {
          continue;
        }
        throw err;
      }
    }
  }

  if (!slug) {
    throw new AppError(500, "SLUG_GENERATION_FAILED", "Could not allocate unique tracking slug");
  }

  await params.store.setSlug(
    slug,
    {
      collaborationId: collab._id.toString(),
      campaignId: campaign._id.toString(),
      targetUrl: campaign.targetUrl,
      redirectUrl: buildUtmRedirectUrl(campaign.targetUrl, campaign._id.toString(), slug)
    },
    SLUG_CACHE_TTL_SEC
  );

  return buildTrackingLinkResponse({
    slug,
    campaignId: campaign._id.toString(),
    targetUrl: campaign.targetUrl,
    shortLinkBaseUrl: params.env.SHORT_LINK_BASE_URL,
    alreadyExisted
  });
}

async function lookupSlugWithFallback(
  slug: string,
  store: AttributionCacheStore
): Promise<SlugCacheEntry | null> {
  const cached = await store.getSlug(slug).catch(() => null);
  if (cached) return cached;

  const collab = await CollaborationModel.findOne({ trackingSlug: slug })
    .select("_id campaignId")
    .lean();
  if (!collab) return null;

  const campaign = await CampaignModel.findById(collab.campaignId)
    .select("targetUrl")
    .lean();
  if (!campaign?.targetUrl) return null;

  const entry: SlugCacheEntry = {
    collaborationId: collab._id.toString(),
    campaignId: collab.campaignId.toString(),
    targetUrl: campaign.targetUrl,
    redirectUrl: buildUtmRedirectUrl(campaign.targetUrl, collab.campaignId.toString(), slug)
  };
  await store.setSlug(slug, entry, SLUG_CACHE_TTL_SEC).catch(() => undefined);
  return entry;
}

export interface HandleRedirectParams {
  slug: string;
  ip: string;
  userAgent: string;
  referrer: string;
  store: AttributionCacheStore;
  rateThresholdPerMin?: number;
  deferClickRecording?: boolean;
}

export type HandleRedirectResult =
  | { found: false }
  | {
      found: true;
      redirectUrl: string;
      slug: string;
      collaborationId: string;
      isUnique: boolean;
      isBot: boolean;
    };

async function recordRedirectClickMetrics(params: {
  slug: string;
  entry: SlugCacheEntry;
  ip: string;
  userAgent: string;
  referrer: string;
  store: AttributionCacheStore;
  rateThreshold: number;
}): Promise<{ isUnique: boolean; isBot: boolean }> {
  const now = new Date();
  const daySalt = getUtcDaySalt();
  const visitorHash = crypto
    .createHash("sha256")
    .update(`${params.ip}|${params.userAgent}|${daySalt}`)
    .digest("hex");

  const ua = parseUserAgentFast(params.userAgent);
  const hitCount =
    params.rateThreshold > 0
      ? await params.store
          .incrementRateBucket(
            params.entry.collaborationId,
            visitorHash,
            BOT_RATE_WINDOW_SEC
          )
          .catch(() => 1)
      : 1;

  const isBot = ua.isBotUa || (params.rateThreshold > 0 && hitCount > params.rateThreshold);
  const isUnique = isBot
    ? false
    : await params.store
        .setUniqueVisitorNx(
          params.entry.collaborationId,
          visitorHash,
          UNIQUE_VISITOR_TTL_SEC
        )
        .catch(() => false);

  await params.store
    .recordClickStats(
      params.entry.collaborationId,
      { isUnique, isBot },
      {
        collaborationId: params.entry.collaborationId,
        campaignId: params.entry.campaignId,
        slug: params.slug,
        ts: now.toISOString(),
        deviceType: isBot ? "bot" : ua.deviceType,
        os: ua.os,
        browser: ua.browser,
        referrer: params.referrer.slice(0, 500),
        visitorHash,
        isUnique,
        isBot
      }
    )
    .catch((err) => {
      logger.warn({ err, slug: params.slug }, "Failed recording click metrics; redirect unaffected");
    });

  return { isUnique, isBot };
}

/** Step 7.2: Fast slug lookup with Mongo fallback, bot classification, unique tracking & UTM 302 resolution. */
export async function handlePublicRedirect(
  params: HandleRedirectParams
): Promise<HandleRedirectResult> {
  const slug = params.slug.trim();
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(slug)) {
    return { found: false };
  }

  const entry = await lookupSlugWithFallback(slug, params.store);
  if (!entry) {
    return { found: false };
  }

  const redirectUrl =
    entry.redirectUrl ?? buildUtmRedirectUrl(entry.targetUrl, entry.campaignId, slug);
  const rateThreshold = params.rateThresholdPerMin ?? DEFAULT_BOT_RATE_THRESHOLD;

  if (params.deferClickRecording) {
    setImmediate(() => {
      void recordRedirectClickMetrics({
        slug,
        entry,
        ip: params.ip,
        userAgent: params.userAgent,
        referrer: params.referrer,
        store: params.store,
        rateThreshold
      });
    });

    return {
      found: true,
      redirectUrl,
      slug,
      collaborationId: entry.collaborationId,
      isUnique: false,
      isBot: false
    };
  }

  const { isUnique, isBot } = await recordRedirectClickMetrics({
    slug,
    entry,
    ip: params.ip,
    userAgent: params.userAgent,
    referrer: params.referrer,
    store: params.store,
    rateThreshold
  });

  return {
    found: true,
    redirectUrl,
    slug,
    collaborationId: entry.collaborationId,
    isUnique,
    isBot
  };
}

/**
 * Step 7.3: Drains queued click events from Redis in batches, bulk-inserts `ClickEvent` rows
 * into MongoDB, and increments non-bot unique counts on `Collaboration.verifiedClicks`.
 */
export async function flushClickQueueBatch(params: {
  store: AttributionCacheStore;
  batchSize?: number;
}): Promise<{ flushed: number; collaborationsUpdated: number }> {
  const batchSize = params.batchSize ?? 500;
  const events = await params.store.popClickBatch(batchSize);
  if (events.length === 0) {
    return { flushed: 0, collaborationsUpdated: 0 };
  }

  const docs = events
    .filter(
      (e) =>
        Types.ObjectId.isValid(e.collaborationId) && Types.ObjectId.isValid(e.campaignId)
    )
    .map((e) => ({
      collaborationId: new Types.ObjectId(e.collaborationId),
      campaignId: new Types.ObjectId(e.campaignId),
      slug: e.slug,
      ts: new Date(e.ts),
      deviceType: e.deviceType,
      os: e.os,
      browser: e.browser,
      referrer: e.referrer,
      visitorHash: e.visitorHash,
      isUnique: Boolean(e.isUnique),
      isBot: Boolean(e.isBot)
    }));

  if (docs.length === 0) {
    return { flushed: 0, collaborationsUpdated: 0 };
  }

  await ClickEventModel.insertMany(docs, { ordered: false });

  const uniqueIncrementMap = new Map<string, number>();
  for (const doc of docs) {
    if (!doc.isBot && doc.isUnique) {
      const id = doc.collaborationId.toString();
      uniqueIncrementMap.set(id, (uniqueIncrementMap.get(id) ?? 0) + 1);
    }
  }

  if (uniqueIncrementMap.size > 0) {
    await CollaborationModel.bulkWrite(
      Array.from(uniqueIncrementMap.entries()).map(([collabId, inc]) => ({
        updateOne: {
          filter: { _id: new Types.ObjectId(collabId) },
          update: { $inc: { verifiedClicks: inc } }
        }
      }))
    );
  }

  return {
    flushed: docs.length,
    collaborationsUpdated: uniqueIncrementMap.size
  };
}

/** P2: Public conversion postback authenticated by `conversionKey` + `slug`, deduping by `orderId`. */
export async function recordConversionPostback(input: {
  slug: string;
  conversionKey: string;
  orderId: string;
  orderValuePaise: number;
}) {
  const collab = await CollaborationModel.findOne({ trackingSlug: input.slug }).select(
    "_id campaignId"
  );
  if (!collab) {
    throw new AppError(404, "SLUG_NOT_FOUND", "Tracking link slug not found");
  }

  const campaign = await CampaignModel.findById(collab.campaignId).select("conversionKey");
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
  }

  const expectedBuf = Buffer.from(campaign.conversionKey, "utf8");
  const actualBuf = Buffer.from(input.conversionKey, "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    throw new AppError(401, "INVALID_CONVERSION_KEY", "Invalid campaign conversionKey");
  }

  try {
    const event = await ConversionEventModel.create({
      collaborationId: collab._id,
      orderId: input.orderId,
      orderValue: input.orderValuePaise,
      ts: new Date()
    });

    await CollaborationModel.updateOne(
      { _id: collab._id },
      { $inc: { conversions: 1 } }
    );

    return {
      accepted: true,
      deduplicated: false,
      conversionId: event._id.toString()
    };
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      return {
        accepted: true,
        deduplicated: true
      };
    }
    throw err;
  }
}
