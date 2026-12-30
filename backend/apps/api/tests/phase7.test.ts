import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { ClickEventModel, CollaborationModel, syncAllModelIndexes } from "../src/models";
import { flushClickQueueBatch } from "../src/modules/attribution/attribution.service";
import {
  createInMemoryAttributionStore,
  createRedisAttributionStore,
  type AttributionCacheStore
} from "../src/modules/attribution/attribution.store";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "https://vrv.io",
  JWT_SECRET: "phase7-attribution-secret-16-chars",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase7_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379"
});

describe("Phase 7: Tracking Links, Sub-25ms Public Redirects & Click Flushing", () => {
  const store = createInMemoryAttributionStore();
  const app = createApp({
    env: TEST_ENV,
    attributionStore: store,
    redirectRateThresholdPerMin: 5
  });

  beforeAll(async () => {
    await mongoose.connect(TEST_ENV.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  it("Steps 7.1–7.3: idempotently creates slugs, serves UTM 302 redirects, detects duplicates/bots, survives Redis outage, and flushes ClickEvents + verifiedClicks", async () => {
    // 1. Setup Brand, Wallet, Published Campaign & Two Creators (1 ACCEPTED, 1 APPLIED)
    const brandAgent = request.agent(app);
    const brandReg = await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Arun Brand",
      email: "arun.p7@brand.co",
      password: "Password@123",
      orgName: "Glow Attribution Org"
    });
    const orgId = brandReg.body.organization._id as string;

    await brandAgent
      .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
      .send({ amountPaise: 10_000_000 })
      .expect(201);

    const cmpRes = await brandAgent.post("/api/v1/campaigns").send({
      title: "Dewy Glow Campaign",
      productCategory: "Skincare",
      targetAudience: "All",
      niches: ["Skincare"],
      briefMarkdown: "## Tracked campaign link test",
      deliverables: [{ type: "REEL", count: 1 }],
      requiredTags: { mentions: ["@glow"], hashtags: ["#ad"] },
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_000_000,
      cpcRate: 500,
      maxBonusPerCreator: 500_000,
      targetUrl: "https://glowskin.in/products/serum?variant=30ml",
      liveDurationDays: 3,
      draftTurnaroundDays: 5,
      applicationDeadline: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      slots: 2,
      budgetTotal: 3_000_000
    });
    const campaignId = cmpRes.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${campaignId}/publish`).expect(200);

    const creatorAgent = request.agent(app);
    await creatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Aarchi Creator",
      email: "aarchi.p7@creator.in",
      password: "Password@123",
      handle: "@aarchip7",
      primaryNiche: "Skincare"
    });

    const otherCreator = request.agent(app);
    await otherCreator.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Other Creator",
      email: "other.p7@creator.in",
      password: "Password@123",
      handle: "@otherp7",
      primaryNiche: "Skincare"
    });

    const pitch = {
      pitch: "Ready to promote the dewy glow serum across Instagram Reels.",
      selectedPlatform: "INSTAGRAM",
      contentFormat: "Reel",
      proposedTurnaroundDays: 3,
      publishWindow: "Within 48h",
      shippingPreference: "HAVE_PRODUCT",
      ratePreference: "ACCEPT_OFFER",
      usageRightsAccepted: true,
      complianceConfirmed: true
    };

    const app1 = await creatorAgent.post(`/api/v1/campaigns/${campaignId}/apply`).send(pitch).expect(201);
    const collabId = app1.body.collaboration.id as string;

    const app2 = await otherCreator.post(`/api/v1/campaigns/${campaignId}/apply`).send(pitch).expect(201);
    const appliedCollabId = app2.body.collaboration.id as string;

    // Disallowed before ACCEPTED (409) & forbidden for Brand or wrong Creator (403)
    await otherCreator.post(`/api/v1/collaborations/${appliedCollabId}/tracking-link`).expect(409);
    await brandAgent.post(`/api/v1/collaborations/${collabId}/tracking-link`).expect(403);
    await otherCreator.post(`/api/v1/collaborations/${collabId}/tracking-link`).expect(403);

    // Accept creator -> ACCEPTED
    await brandAgent.post(`/api/v1/collaborations/${collabId}/accept`).expect(200);

    // Step 7.1: Concurrent & sequential calls are strictly idempotent
    const [link1, link2] = await Promise.all([
      creatorAgent.post(`/api/v1/collaborations/${collabId}/tracking-link`),
      creatorAgent.post(`/api/v1/collaborations/${collabId}/tracking-link`)
    ]);
    expect(link1.status).toBe(200);
    expect(link2.status).toBe(200);
    expect(link1.body.slug).toMatch(/^[a-zA-Z0-9]{8}$/);
    expect(link1.body.slug).toBe(link2.body.slug);
    expect(link1.body.shortUrl).toBe(`https://vrv.io/c/${link1.body.slug}`);
    expect(link1.body.utmUrl).toContain("variant=30ml");
    expect(link1.body.utmUrl).toContain("utm_source=verve");
    expect(link1.body.utmUrl).toContain("utm_medium=influencer");
    expect(link1.body.utmUrl).toContain(`utm_campaign=${campaignId}`);
    expect(link1.body.utmUrl).toContain(`utm_content=${link1.body.slug}`);

    const link3 = await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/tracking-link`)
      .expect(200);
    expect(link3.body.slug).toBe(link1.body.slug);
    expect(link3.body.alreadyExisted).toBe(true);

    const slug = link1.body.slug as string;

    // Step 7.2: Unknown slugs return 404 cleanly
    await request(app).get("/r/unknownslug99").set("Accept", "application/json").expect(404);
    await request(app).get("/c/doesnotexist").expect(404);

    // Visitor 1 initial click via /r/:slug -> 302 with UTM params (unique)
    const redirect1 = await request(app)
      .get(`/r/${slug}`)
      .set("X-Forwarded-For", "203.0.113.10")
      .set(
        "User-Agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36"
      )
      .set("Referer", "https://instagram.com/reel/abc")
      .expect(302);
    expect(redirect1.headers.location).toBe(link1.body.utmUrl);

    // Visitor 1 duplicate click within 24h -> 302 but NOT unique
    await request(app)
      .get(`/c/${slug}`)
      .set("X-Forwarded-For", "203.0.113.10")
      .set(
        "User-Agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36"
      )
      .expect(302);

    // Visitor 2 on mobile Safari -> unique
    await request(app)
      .get(`/r/${slug}`)
      .set("X-Forwarded-For", "203.0.113.25")
      .set(
        "User-Agent",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"
      )
      .expect(302);

    // Known bot crawler UA -> redirects 302 cleanly, counted as bot (non-unique)
    await request(app)
      .get(`/r/${slug}`)
      .set("X-Forwarded-For", "66.249.66.1")
      .set("User-Agent", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")
      .expect(302);

    // Check Redis hash counters immediately
    const counters = await store.getClickCounters(collabId);
    expect(counters).toEqual({ total: 4, unique: 2, bot: 1 });

    // Rate-limit flood triggers bot detection once threshold exceeded (>5 in 60s)
    for (let i = 0; i < 6; i += 1) {
      await request(app)
        .get(`/r/${slug}`)
        .set("X-Forwarded-For", "198.51.100.77")
        .set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0")
        .expect(302);
    }
    const afterFlood = await store.getClickCounters(collabId);
    // Out of 6 identical flood hits: 1st = unique, hits 2..5 = non-unique humans, 6th = bot (>5 threshold)
    expect(afterFlood).toEqual({ total: 10, unique: 3, bot: 2 });

    // Redis-down resilience: Mongo fallback still resolves and returns 302 cleanly
    const nullRedisApp = createApp({
      env: TEST_ENV,
      attributionStore: createRedisAttributionStore(() => null)
    });
    const fallbackRes = await request(nullRedisApp).get(`/r/${slug}`).expect(302);
    expect(fallbackRes.headers.location).toBe(link1.body.utmUrl);

    const throwingStore: AttributionCacheStore = {
      async getSlug() {
        throw new Error("ECONNREFUSED redis");
      },
      async setSlug() {
        throw new Error("ECONNREFUSED redis");
      },
      async setUniqueVisitorNx() {
        throw new Error("ECONNREFUSED redis");
      },
      async incrementRateBucket() {
        throw new Error("ECONNREFUSED redis");
      },
      async recordClickStats() {
        throw new Error("ECONNREFUSED redis");
      },
      async popClickBatch() {
        return [];
      },
      async getClickCounters() {
        return { total: 0, unique: 0, bot: 0 };
      }
    };
    const brokenRedisApp = createApp({
      env: TEST_ENV,
      attributionStore: throwingStore
    });
    const brokenRes = await request(brokenRedisApp).get(`/c/${slug}`).expect(302);
    expect(brokenRes.headers.location).toBe(link1.body.utmUrl);

    // Step 7.3: Batch flush queued events into ClickEvent collection & Collaboration.verifiedClicks
    const flushRes = await flushClickQueueBatch({ store, batchSize: 100 });
    expect(flushRes.flushed).toBe(10);
    expect(flushRes.collaborationsUpdated).toBe(1);

    // Re-flushing empty queue is a no-op (no double counting)
    const emptyFlush = await flushClickQueueBatch({ store, batchSize: 100 });
    expect(emptyFlush).toEqual({ flushed: 0, collaborationsUpdated: 0 });

    const persistedEvents = await ClickEventModel.find({
      collaborationId: new mongoose.Types.ObjectId(collabId)
    });
    expect(persistedEvents).toHaveLength(10);
    expect(persistedEvents.filter((e) => e.isBot)).toHaveLength(2);
    expect(persistedEvents.filter((e) => !e.isBot && e.isUnique)).toHaveLength(3);

    const refreshedCollab = await CollaborationModel.findById(collabId);
    expect(refreshedCollab?.verifiedClicks).toBe(3);

    // Analytics endpoint reflects flushed ClickEvents & Collaboration.verifiedClicks accurately
    const analyticsRes = await brandAgent
      .get(`/api/v1/campaigns/${campaignId}/analytics`)
      .expect(200);
    expect(analyticsRes.body.summary.totalVerifiedClicks).toBe(3);
    expect(analyticsRes.body.summary.totalBotClicks).toBe(2);
  });
});
