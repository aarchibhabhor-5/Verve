import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { registerRealtimePublisher, type RealtimeDispatchPayload } from "../src/integrations/realtime";
import type { R2Service } from "../src/integrations/r2";
import {
  CampaignModel,
  CollaborationModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  WalletTransactionModel,
  syncAllModelIndexes
} from "../src/models";
import { createInMemoryAttributionStore } from "../src/modules/attribution/attribution.store";
import { processSettlementJob } from "../src/modules/settlement/settlement.service";
import {
  createDefaultProviderRegistry,
  YouTubeProvider,
  type PostProvider
} from "../src/modules/verification/providers";
import { processVerificationJob } from "../src/modules/verification/verification.service";
import {
  buildSettlementJobId,
  buildVerifyJobId,
  type LifecycleQueueDispatcher,
  type SettlementJobData,
  type VerificationJobData
} from "../src/queues/lifecycle.queues";
import { runWatchdogSweep } from "../src/workers/watchdog.worker";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "https://vrv.io",
  JWT_SECRET: "phase8-verify-settle-secret-16",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase8_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379",
  VERIFY_INTERVAL_MS: "86400000",
  VERIFY_CONFIRM_DELAY_MS: "60000",
  WATCHDOG_INTERVAL_MS: "21600000",
  TDS_RATE: "0.10",
  DEMO_MODE: "true",
  YOUTUBE_API_KEY: "test-yt-api-key"
});

function createInMemoryR2Store() {
  const objects = new Map<string, { data: Buffer; contentType: string }>();
  let failNextUpload = false;

  const service: R2Service = {
    async presignCoverUpload({ orgId, filename }) {
      const key = `covers/${orgId}/${filename}`;
      return { key, uploadUrl: `https://r2.test/put/${key}`, publicUrl: `https://r2.test/${key}` };
    },
    async presignUpload({ key }) {
      return `https://r2.test/put/${key}?X-Amz-Signature=mock`;
    },
    async presignDownload({ key }) {
      return `https://r2.test/get/${encodeURIComponent(key)}?X-Amz-Signature=mockpdf`;
    },
    async headObject(key) {
      const item = objects.get(key);
      return item
        ? { exists: true, contentLength: item.data.byteLength, contentType: item.contentType }
        : { exists: false };
    },
    async downloadToFile(key, destPath) {
      const item = objects.get(key);
      if (!item) throw new Error(`Missing R2 object ${key}`);
      await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
      await fs.promises.writeFile(destPath, item.data);
    },
    async uploadFile(key, filePath, contentType) {
      if (failNextUpload) {
        failNextUpload = false;
        throw new Error("Simulated transient R2 upload failure");
      }
      const data = await fs.promises.readFile(filePath);
      objects.set(key, { data, contentType });
    },
    async deleteObject(key) {
      objects.delete(key);
    }
  };

  return {
    objects,
    service,
    setFailNextUpload(flag: boolean) {
      failNextUpload = flag;
    }
  };
}

function createMemoryLifecycleQueues(): LifecycleQueueDispatcher & {
  pendingVerifications: Array<{ jobId: string; delayMs: number; data: VerificationJobData }>;
  pendingSettlements: Array<{ jobId: string; data: SettlementJobData }>;
  cancelledCollabs: string[];
  reset: () => void;
} {
  const pendingVerifications: Array<{ jobId: string; delayMs: number; data: VerificationJobData }> = [];
  const pendingSettlements: Array<{ jobId: string; data: SettlementJobData }> = [];
  const cancelledCollabs: string[] = [];

  return {
    pendingVerifications,
    pendingSettlements,
    cancelledCollabs,
    reset() {
      pendingVerifications.length = 0;
      pendingSettlements.length = 0;
      cancelledCollabs.length = 0;
    },
    async enqueueVerification(data, delayMs) {
      const jobId = buildVerifyJobId(data.collaborationId, data.dayNumber, Boolean(data.isConfirmCheck));
      pendingVerifications.push({ jobId, delayMs, data });
      return { jobId };
    },
    async cancelPendingVerifications(collaborationId) {
      cancelledCollabs.push(collaborationId);
      for (let i = pendingVerifications.length - 1; i >= 0; i -= 1) {
        if (pendingVerifications[i]?.data.collaborationId === collaborationId) {
          pendingVerifications.splice(i, 1);
        }
      }
    },
    async enqueueSettlement(data) {
      const jobId = buildSettlementJobId(data.collaborationId);
      pendingSettlements.push({ jobId, data });
      return { jobId };
    },
    async close() {}
  };
}

describe("Phase 8: Live Post Verification, Settlement, PDFs & Deadline Watchdog", () => {
  const r2Store = createInMemoryR2Store();
  const lifecycleQueues = createMemoryLifecycleQueues();
  const attributionStore = createInMemoryAttributionStore();

  let youtubeMode: "OK" | "TRANSIENT" | "PRIVATE" | "DELETED" = "OK";
  const switchableYoutubeProvider: PostProvider = {
    platform: "YOUTUBE",
    async check() {
      if (youtubeMode === "TRANSIENT") {
        return { outcome: "TRANSIENT_ERROR", captionMatched: false, httpStatus: 503, detail: "YouTube 503" };
      }
      if (youtubeMode === "PRIVATE") {
        return { outcome: "PRIVATE", captionMatched: false, httpStatus: 200, detail: "Video set private" };
      }
      if (youtubeMode === "DELETED") {
        return { outcome: "DELETED", captionMatched: false, httpStatus: 404, detail: "Video deleted" };
      }
      return { outcome: "OK", captionMatched: true, httpStatus: 200, detail: "Verified OK" };
    }
  };

  const providers = {
    ...createDefaultProviderRegistry(TEST_ENV),
    YOUTUBE: switchableYoutubeProvider
  };

  const app = createApp({
    env: TEST_ENV,
    r2Service: r2Store.service,
    attributionStore,
    lifecycleQueues,
    postProviders: providers
  });

  beforeAll(async () => {
    await mongoose.connect(TEST_ENV.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();
  });

  afterEach(() => {
    vi.useRealTimers();
    registerRealtimePublisher(null);
    lifecycleQueues.reset();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  async function seedApprovedCollaboration(params: {
    brandEmail: string;
    creatorEmail: string;
    liveDurationDays: number;
    compensationType?: "FIXED" | "AFFILIATE_CPC";
    payoutPerCreator?: number;
    cpcRate?: number;
    maxBonusPerCreator?: number;
  }) {
    const brandAgent = request.agent(app);
    const brandReg = await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Brand Owner",
      email: params.brandEmail,
      password: "Password@123",
      orgName: `Brand-${cryptoRandomTag()}`
    });
    const orgId = brandReg.body.organization._id as string;

    await brandAgent
      .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
      .send({ amountPaise: 50_000_000 })
      .expect(201);

    const payout = params.payoutPerCreator ?? 1_000_000;
    const bonus = params.compensationType === "AFFILIATE_CPC" ? (params.maxBonusPerCreator ?? 300_000) : 0;

    const cmpRes = await brandAgent.post("/api/v1/campaigns").send({
      title: `Live Campaign ${params.liveDurationDays}d`,
      productCategory: "Skincare",
      targetAudience: "Creators",
      niches: ["Skincare"],
      briefMarkdown: "## Live compliance check brief",
      deliverables: [{ type: "SHORT", count: 1 }],
      requiredTags: { mentions: ["@skincareco"], hashtags: ["#ad", "#GlowTest"] },
      compensationType: params.compensationType ?? "FIXED",
      payoutPerCreator: payout,
      cpcRate: params.compensationType === "AFFILIATE_CPC" ? (params.cpcRate ?? 500) : 0,
      maxBonusPerCreator: bonus,
      targetUrl: "https://skincareco.in/glow",
      liveDurationDays: params.liveDurationDays,
      draftTurnaroundDays: 5,
      applicationDeadline: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      slots: 3,
      budgetTotal: 3 * (payout + bonus)
    });
    const campaignId = cmpRes.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${campaignId}/publish`).expect(200);

    const creatorAgent = request.agent(app);
    const creatorReg = await creatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Creator User",
      email: params.creatorEmail,
      password: "Password@123",
      handle: `@creator_${cryptoRandomTag()}`,
      primaryNiche: "Skincare"
    });
    const creatorId = creatorReg.body.user._id as string;

    const applyRes = await creatorAgent
      .post(`/api/v1/campaigns/${campaignId}/apply`)
      .send({
        pitch: "Ready to film and publish compliant short video.",
        selectedPlatform: "YOUTUBE",
        contentFormat: "YouTube Short",
        proposedTurnaroundDays: 3,
        publishWindow: "Within 48h",
        shippingPreference: "HAVE_PRODUCT",
        ratePreference: "ACCEPT_OFFER",
        usageRightsAccepted: true,
        complianceConfirmed: true
      })
      .expect(201);
    const collabId = applyRes.body.collaboration.id as string;

    await brandAgent.post(`/api/v1/collaborations/${collabId}/accept`).expect(200);

    // Move ACCEPTED -> DRAFT_SUBMITTED -> APPROVED_TO_POST cleanly via status updates in setup helper
    await CollaborationModel.findByIdAndUpdate(collabId, {
      $set: { status: "APPROVED_TO_POST" }
    });

    return { brandAgent, creatorAgent, orgId, campaignId, collabId, creatorId };
  }

  function cryptoRandomTag() {
    return Math.random().toString(36).slice(2, 8);
  }

  it("Step 8.1: validates YouTubeProvider Shorts normalization + 30s cache, Instagram flag, Demo endpoints, and keeps APPROVED_TO_POST on initial check failure", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-31T10:00:00.000Z"));

    // YouTubeProvider normalization + 30s result cache + error classifications
    let ytCalls = 0;
    let mockYtBody: unknown = {
      items: [
        {
          snippet: {
            title: "Morning Serum #ad",
            description: "Trying @skincareco #GlowTest today"
          },
          status: { privacyStatus: "public" }
        }
      ]
    };
    let mockYtStatus = 200;

    const ytProvider = new YouTubeProvider({
      apiKey: "yt-key",
      fetchImpl: (async () => {
        ytCalls += 1;
        return new Response(JSON.stringify(mockYtBody), { status: mockYtStatus });
      }) as typeof fetch
    });

    const reqs = { mentions: ["@skincareco"], hashtags: ["#ad", "#GlowTest"] };
    const r1 = await ytProvider.check("https://youtube.com/shorts/dQw4w9WgXcQ", reqs);
    expect(r1.outcome).toBe("OK");
    expect(ytCalls).toBe(1);

    // Second check within 30s hits cache (no extra YouTube API fetch)
    vi.advanceTimersByTime(15_000);
    const r2 = await ytProvider.check("https://youtu.be/dQw4w9WgXcQ", reqs);
    expect(r2.outcome).toBe("OK");
    expect(ytCalls).toBe(1);

    // Beyond 30s expires cache; private -> PRIVATE; empty -> DELETED; 429 -> TRANSIENT_ERROR
    vi.advanceTimersByTime(20_000);
    mockYtBody = { items: [{ snippet: { title: "x" }, status: { privacyStatus: "private" } }] };
    const rPriv = await ytProvider.check("https://www.youtube.com/watch?v=dQw4w9WgXcQ", reqs);
    expect(rPriv.outcome).toBe("PRIVATE");
    expect(ytCalls).toBe(2);

    ytProvider.clearCache();
    mockYtBody = { items: [] };
    expect((await ytProvider.check("https://youtube.com/shorts/dQw4w9WgXcQ", reqs)).outcome).toBe("DELETED");

    ytProvider.clearCache();
    mockYtStatus = 429;
    expect((await ytProvider.check("https://youtube.com/shorts/dQw4w9WgXcQ", reqs)).outcome).toBe("TRANSIENT_ERROR");

    // Seed approved collaboration & test live-post rejections + Demo target
    const { creatorAgent, collabId } = await seedApprovedCollaboration({
      brandEmail: "brand81@test.co",
      creatorEmail: "creator81@test.in",
      liveDurationDays: 3
    });

    // Instagram disabled behind ENABLE_INSTAGRAM=false
    const igFail = await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/live-post`)
      .send({ url: "https://instagram.com/reel/abc123" })
      .expect(400);
    expect(igFail.body.error.code).toBe("PLATFORM_DISABLED");

    // Create demo post missing #ad -> initial submit rejects 400 and preserves APPROVED_TO_POST
    const badDemo = await creatorAgent
      .post("/api/v1/demo/posts")
      .send({ title: "No disclosure", caption: "@skincareco #GlowTest amazing serum" })
      .expect(201);
    const missingAdRes = await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/live-post`)
      .send({ url: badDemo.body.post.url })
      .expect(400);
    expect(missingAdRes.body.error.details.reasons.some((r: string) => r.includes("#ad"))).toBe(true);
    expect((await CollaborationModel.findById(collabId))?.status).toBe("APPROVED_TO_POST");

    // Create private demo post -> initial submit rejects 400 and preserves APPROVED_TO_POST
    const privDemo = await creatorAgent
      .post("/api/v1/demo/posts")
      .send({
        title: "Hidden clip",
        caption: "@skincareco #GlowTest #ad",
        privacyStatus: "private"
      })
      .expect(201);
    const privRes = await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/live-post`)
      .send({ url: privDemo.body.post.url })
      .expect(400);
    expect(privRes.body.error.details.outcome).toBe("PRIVATE");
    expect((await CollaborationModel.findById(collabId))?.status).toBe("APPROVED_TO_POST");

    // Flip post public & verify public /demo-post/:id endpoint
    const goodDemo = await creatorAgent
      .post("/api/v1/demo/posts")
      .send({ title: "Good Reel", caption: "Daily drop @skincareco #GlowTest #ad" })
      .expect(201);
    await request(app).get(`/demo-post/${goodDemo.body.post.id}`).expect(200);

    // Submit compliant post -> transitions APPROVED_TO_POST -> LIVE_MONITORING + schedules Day 1
    const liveOk = await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/live-post`)
      .send({ url: goodDemo.body.post.url })
      .expect(200);
    expect(liveOk.body.collaboration.status).toBe("LIVE_MONITORING");
    expect(liveOk.body.collaboration.daysVerified).toBe(0);
    expect(lifecycleQueues.pendingVerifications).toHaveLength(1);
    expect(lifecycleQueues.pendingVerifications[0]?.data.dayNumber).toBe(1);

    // Deleting demo post flips public endpoint to 404
    await creatorAgent.post(`/api/v1/demo/posts/${goodDemo.body.post.id}/delete`).expect(200);
    await request(app).get(`/demo-post/${goodDemo.body.post.id}`).expect(404);

    // Non-DEMO_MODE blocks demo routes (404)
    const prodEnv = parseEnv({ ...process.env, JWT_SECRET: "prod-secret-at-least-16-chars", MONGODB_URI: TEST_ENV.MONGODB_URI, REDIS_URL: TEST_ENV.REDIS_URL, DEMO_MODE: "false" });
    const nonDemoApp = createApp({ env: prodEnv, r2Service: r2Store.service, lifecycleQueues });
    await request(nonDemoApp).get(`/demo-post/${goodDemo.body.post.id}`).expect(404);
  });

  it("Step 8.2: fake-clock tests verify 5-day, 10-day, and 30-day happy paths, Day-3 breach freeze, false-alarm recovery, transient error safety, and duplicate job idempotency", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-31T00:00:00.000Z"));

    // 1. 5-day, 10-day, and 30-day happy paths
    for (const days of [5, 10, 30]) {
      lifecycleQueues.reset();
      const { creatorAgent, collabId } = await seedApprovedCollaboration({
        brandEmail: `brand_${days}d@test.co`,
        creatorEmail: `creator_${days}d@test.in`,
        liveDurationDays: days
      });

      const demo = await creatorAgent
        .post("/api/v1/demo/posts")
        .send({ title: `${days}d Short`, caption: "@skincareco #GlowTest #ad" })
        .expect(201);

      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/live-post`)
        .send({ url: demo.body.post.url })
        .expect(200);

      for (let day = 1; day <= days; day += 1) {
        const nextJob = lifecycleQueues.pendingVerifications.shift()!;
        expect(nextJob.data.dayNumber).toBe(day);
        vi.advanceTimersByTime(TEST_ENV.VERIFY_INTERVAL_MS);

        const stepRes = await processVerificationJob(nextJob.data, {
          env: TEST_ENV,
          lifecycleQueues,
          r2: r2Store.service
        });
        expect(stepRes.outcome).toBe("OK");
        expect(stepRes.daysVerified).toBe(day);

        // Duplicate late delivery of Day `day` is an idempotent no-op
        const dupRes = await processVerificationJob(nextJob.data, {
          env: TEST_ENV,
          lifecycleQueues,
          r2: r2Store.service
        });
        expect(dupRes.skipped).toBe(true);
      }

      expect(lifecycleQueues.pendingSettlements).toHaveLength(1);
      expect(lifecycleQueues.pendingVerifications).toHaveLength(0);
    }

    // 2. Transient error retry safety + false-alarm recovery + Day 3 breach freeze
    lifecycleQueues.reset();
    youtubeMode = "OK";

    const { brandAgent, creatorAgent, orgId, collabId, creatorId } = await seedApprovedCollaboration({
      brandEmail: "brand_breach10@test.co",
      creatorEmail: "creator_breach10@test.in",
      liveDurationDays: 10
    });

    await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/live-post`)
      .send({ url: "https://youtube.com/shorts/switch12345" })
      .expect(200);

    // Day 1: transient error throws cleanly without breaching or advancing daysVerified
    lifecycleQueues.pendingVerifications.shift();
    youtubeMode = "TRANSIENT";
    await expect(
      processVerificationJob({ collaborationId: collabId, dayNumber: 1 }, { env: TEST_ENV, lifecycleQueues, providers })
    ).rejects.toThrow("Transient verification error");
    expect((await CollaborationModel.findById(collabId))?.status).toBe("LIVE_MONITORING");
    expect((await CollaborationModel.findById(collabId))?.daysVerified).toBe(0);

    // Day 1 false-alarm recovery: first check PRIVATE -> schedules 60s confirm -> restored OK before confirm!
    youtubeMode = "PRIVATE";
    const alarmRes = await processVerificationJob(
      { collaborationId: collabId, dayNumber: 1 },
      { env: TEST_ENV, lifecycleQueues, providers }
    );
    expect(alarmRes.confirmationQueued).toBe(true);
    expect(alarmRes.breached).toBe(false);
    expect((await CollaborationModel.findById(collabId))?.status).toBe("LIVE_MONITORING");

    vi.advanceTimersByTime(TEST_ENV.VERIFY_CONFIRM_DELAY_MS);
    youtubeMode = "OK";
    const confirmJob = lifecycleQueues.pendingVerifications.shift()!;
    const recoveredRes = await processVerificationJob(confirmJob.data, {
      env: TEST_ENV,
      lifecycleQueues,
      providers
    });
    expect(recoveredRes.outcome).toBe("OK");
    expect(recoveredRes.daysVerified).toBe(1);

    // Day 2 passes cleanly
    vi.advanceTimersByTime(TEST_ENV.VERIFY_INTERVAL_MS);
    const day2Job = lifecycleQueues.pendingVerifications.shift()!;
    await processVerificationJob(day2Job.data, { env: TEST_ENV, lifecycleQueues, providers });
    expect((await CollaborationModel.findById(collabId))?.daysVerified).toBe(2);

    // Day 3 deleted -> initial negative check -> 60s later confirm -> BREACHED!
    vi.advanceTimersByTime(TEST_ENV.VERIFY_INTERVAL_MS);
    youtubeMode = "DELETED";
    const day3Job = lifecycleQueues.pendingVerifications.shift()!;
    const day3Initial = await processVerificationJob(day3Job.data, {
      env: TEST_ENV,
      lifecycleQueues,
      providers
    });
    expect(day3Initial.confirmationQueued).toBe(true);

    vi.advanceTimersByTime(TEST_ENV.VERIFY_CONFIRM_DELAY_MS);
    const day3Confirm = lifecycleQueues.pendingVerifications.shift()!;
    const day3Breach = await processVerificationJob(day3Confirm.data, {
      env: TEST_ENV,
      lifecycleQueues,
      providers
    });
    expect(day3Breach.breached).toBe(true);
    expect(lifecycleQueues.cancelledCollabs).toContain(collabId);

    const breachedCollab = await CollaborationModel.findById(collabId);
    expect(breachedCollab?.status).toBe("BREACHED");
    expect(breachedCollab?.breach.reason).toContain("DELETED");
    expect((await InvoiceModel.findOne({ collaborationId: collabId }))?.status).toBe("LOCKED");
    expect((await UserModel.findById(creatorId))?.creatorProfile?.reliabilityScore).toBe(80); // 95 - 15
    expect(await NotificationModel.countDocuments({ orgId, type: "breach" })).toBeGreaterThanOrEqual(1);

    // Resolve breach with REFUND -> invoice VOID + wallet refunded
    await creatorAgent.post(`/api/v1/collaborations/${collabId}/resolve-breach`).send({ action: "REFUND" }).expect(403);
    const orgBeforeRefund = await OrganizationModel.findById(orgId);
    const refundRes = await brandAgent
      .post(`/api/v1/collaborations/${collabId}/resolve-breach`)
      .send({ action: "REFUND" })
      .expect(200);
    expect(refundRes.body.invoice.status).toBe("VOID");
    expect(refundRes.body.collaboration.breach.resolution).toBe("REFUNDED");
    const orgAfterRefund = await OrganizationModel.findById(orgId);
    expect(orgAfterRefund!.walletBalance).toBe(orgBeforeRefund!.walletBalance + 1_000_000);
    expect(orgAfterRefund!.lockedBalance).toBe(0);
    await brandAgent.post(`/api/v1/collaborations/${collabId}/resolve-breach`).send({ action: "RELEASE" }).expect(409);
  });

  it("Step 8.3: runs idempotent settlement worker with capped click bonus, 10% TDS, independent pdfkit Sec 194J R2 archiving, signed PDF redirect, and creator withdrawal", async () => {
    const { brandAgent, creatorAgent, orgId, collabId, creatorId } = await seedApprovedCollaboration({
      brandEmail: "brand83@test.co",
      creatorEmail: "creator83@test.in",
      liveDurationDays: 3,
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_000_000, // ₹10,000
      cpcRate: 500, // ₹5/click
      maxBonusPerCreator: 300_000 // ₹3,000 cap (locked total = ₹13,000 = 1,300,000p)
    });

    const demo = await creatorAgent
      .post("/api/v1/demo/posts")
      .send({ title: "Affiliate Launch", caption: "@skincareco #GlowTest #ad" })
      .expect(201);

    await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/live-post`)
      .send({ url: demo.body.post.url })
      .expect(200);

    // Clear 3 days using verify-now (DEMO_MODE=true)
    for (let d = 1; d <= 3; d += 1) {
      await creatorAgent.post(`/api/v1/collaborations/${collabId}/verify-now`).expect(200);
    }

    // Seed 800 unique non-bot clicks (800 * 500 = 400,000p raw bonus -> strictly capped at 300,000p)
    await CollaborationModel.findByIdAndUpdate(collabId, { $set: { verifiedClicks: 800 } });

    // Simulate transient R2 upload error during initial settlement: escrow STILL unlocks cleanly!
    r2Store.setFailNextUpload(true);
    const firstSettle = await processSettlementJob(collabId, {
      env: TEST_ENV,
      r2: r2Store.service,
      attributionStore,
      throwOnPdfFailure: false
    });
    expect(firstSettle.pdfKey).toBeUndefined();

    const completedCollab = await CollaborationModel.findById(collabId);
    expect(completedCollab?.status).toBe("COMPLETED");

    const unlockedInvoice = await InvoiceModel.findOne({ collaborationId: collabId });
    expect(unlockedInvoice?.status).toBe("UNLOCKED");
    expect(unlockedInvoice?.baseAmount).toBe(1_000_000);
    expect(unlockedInvoice?.clickBonusAmount).toBe(300_000); // capped at maxBonusPerCreator
    expect(unlockedInvoice?.totalAmount).toBe(1_300_000);
    expect(unlockedInvoice?.tdsRate).toBe(0.1);
    expect(unlockedInvoice?.tdsAmount).toBe(130_000);
    expect(unlockedInvoice?.netAmount).toBe(1_170_000);

    // Retry settlement -> skips escrow/transition cleanly and finishes PDF generation!
    const retryPdfSettle = await processSettlementJob(collabId, {
      env: TEST_ENV,
      r2: r2Store.service,
      attributionStore
    });
    expect(retryPdfSettle.pdfKey).toMatch(/^invoices\/.*\.pdf$/);

    const pdfObj = r2Store.objects.get(retryPdfSettle.pdfKey!);
    expect(pdfObj).toBeDefined();
    expect(pdfObj!.data.byteLength).toBeGreaterThan(800);
    expect(pdfObj!.data.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");

    // Duplicate settlement invocation is strictly idempotent no-op
    const dupSettle = await processSettlementJob(collabId, {
      env: TEST_ENV,
      r2: r2Store.service,
      attributionStore
    });
    expect(dupSettle.skipped).toBe(true);

    // GET /invoices/:id/pdf returns 302 signed URL for creator & brand owner
    const invoiceId = unlockedInvoice!._id.toString();
    const creatorPdfRes = await creatorAgent.get(`/api/v1/invoices/${invoiceId}/pdf`).expect(302);
    expect(creatorPdfRes.headers.location).toContain("X-Amz-Signature=mockpdf");
    await brandAgent.get(`/api/v1/invoices/${invoiceId}/pdf`).expect(302);

    // Creator withdraws unlocked invoice (UNLOCKED -> PAID + PAYOUT ledger tx)
    const withdrawRes = await creatorAgent
      .post(`/api/v1/creator/payouts/${invoiceId}/withdraw`)
      .expect(200);
    expect(withdrawRes.body.invoice.status).toBe("PAID");
    expect(withdrawRes.body.transaction.type).toBe("PAYOUT");

    // Re-withdrawing returns 409
    await creatorAgent.post(`/api/v1/creator/payouts/${invoiceId}/withdraw`).expect(409);

    // Verify excess return on under-cap Affiliate CPC settlement
    const deal2 = await seedApprovedCollaboration({
      brandEmail: "brand83b@test.co",
      creatorEmail: "creator83b@test.in",
      liveDurationDays: 1,
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_000_000,
      cpcRate: 500,
      maxBonusPerCreator: 400_000
    });
    const orgBeforeExcess = await OrganizationModel.findById(deal2.orgId);
    const demo2 = await deal2.creatorAgent
      .post("/api/v1/demo/posts")
      .send({ title: "Excess Test", caption: "@skincareco #GlowTest #ad" })
      .expect(201);
    await deal2.creatorAgent
      .post(`/api/v1/collaborations/${deal2.collabId}/live-post`)
      .send({ url: demo2.body.post.url })
      .expect(200);
    await CollaborationModel.findByIdAndUpdate(deal2.collabId, { $set: { verifiedClicks: 100 } }); // bonus = 50,000 -> unused 350,000 returned
    await deal2.creatorAgent.post(`/api/v1/collaborations/${deal2.collabId}/verify-now`).expect(200);
    await processSettlementJob(deal2.collabId, { env: TEST_ENV, r2: r2Store.service, attributionStore });

    const orgAfterExcess = await OrganizationModel.findById(deal2.orgId);
    expect(orgAfterExcess!.walletBalance).toBe(orgBeforeExcess!.walletBalance + 350_000);
    expect(orgAfterExcess!.lockedBalance).toBe(0);
    expect((await UserModel.findById(creatorId))?.creatorProfile?.stats.completed).toBe(1);
    expect(await WalletTransactionModel.countDocuments({ orgId, type: "ESCROW_RELEASE" })).toBe(1);
  });

  it("Step 8.4: fake-clock deadline watchdog sends single 48h reminder, releases 72h overdue slot + escrow, and throttles 72h brand nudges", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = new Date("2026-12-01T00:00:00.000Z");
    vi.setSystemTime(t0);

    const brandAgent = request.agent(app);
    const brandReg = await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Watchdog Brand",
      email: "wd.brand@test.co",
      password: "Password@123",
      orgName: "Watchdog Org"
    });
    const orgId = brandReg.body.organization._id as string;
    await brandAgent.post(`/api/v1/orgs/${orgId}/wallet/deposit`).send({ amountPaise: 10_000_000 }).expect(201);

    const cmpRes = await brandAgent.post("/api/v1/campaigns").send({
      title: "Watchdog Campaign",
      productCategory: "Skincare",
      targetAudience: "All",
      niches: ["Skincare"],
      briefMarkdown: "## Watchdog SLA test",
      deliverables: [{ type: "REEL", count: 1 }],
      requiredTags: { mentions: ["@wd"], hashtags: ["#ad"] },
      compensationType: "FIXED",
      payoutPerCreator: 1_500_000,
      targetUrl: "https://wd.co/product",
      liveDurationDays: 3,
      draftTurnaroundDays: 5, // draftDueAt = T0 + 5d
      applicationDeadline: new Date(t0.getTime() + 30 * 86_400_000).toISOString(),
      slots: 2,
      budgetTotal: 3_000_000
    });
    const campaignId = cmpRes.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${campaignId}/publish`).expect(200);

    const creatorA = request.agent(app);
    const regA = await creatorA.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Overdue Creator",
      email: "wd.creatorA@test.in",
      password: "Password@123",
      handle: "@creatorwdA",
      primaryNiche: "Skincare"
    });
    const creatorB = request.agent(app);
    await creatorB.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Submitted Creator",
      email: "wd.creatorB@test.in",
      password: "Password@123",
      handle: "@creatorwdB",
      primaryNiche: "Skincare"
    });

    const pitch = {
      pitch: "Ready to execute campaign within deadline.",
      selectedPlatform: "INSTAGRAM",
      contentFormat: "Reel",
      proposedTurnaroundDays: 5,
      publishWindow: "Within 48h",
      shippingPreference: "HAVE_PRODUCT",
      ratePreference: "ACCEPT_OFFER",
      usageRightsAccepted: true,
      complianceConfirmed: true
    };
    const appA = await creatorA.post(`/api/v1/campaigns/${campaignId}/apply`).send(pitch).expect(201);
    const appB = await creatorB.post(`/api/v1/campaigns/${campaignId}/apply`).send(pitch).expect(201);
    const collabAId = appA.body.collaboration.id as string;
    const collabBId = appB.body.collaboration.id as string;

    await brandAgent.post(`/api/v1/collaborations/${collabAId}/accept`).expect(200);
    await brandAgent.post(`/api/v1/collaborations/${collabBId}/accept`).expect(200);

    // Move collabB into DRAFT_SUBMITTED at T0 (no review decision)
    await CollaborationModel.findByIdAndUpdate(collabBId, {
      $set: { status: "DRAFT_SUBMITTED" },
      $push: {
        auditTrail: {
          at: t0,
          fromStatus: "ACCEPTED",
          toStatus: "DRAFT_SUBMITTED",
          actorId: null,
          detail: "Draft v1 submitted at T0"
        }
      }
    });

    // Advance +48h (still 3 days left before draftDueAt; <72h for review) -> 0 actions
    vi.setSystemTime(new Date(t0.getTime() + 48 * 3_600_000));
    const earlySweep = await runWatchdogSweep({ env: TEST_ENV });
    expect(earlySweep).toEqual({ draftRemindersSent: 0, overdueSlotsReleased: 0, brandNudgesSent: 0 });

    // Advance to T0 + 3d + 1h (within 48h of T0 + 5d deadline!) -> 1 creator reminder + 1 brand nudge (at 73h)
    const tReminder = new Date(t0.getTime() + 73 * 3_600_000);
    vi.setSystemTime(tReminder);
    const firstSweep = await runWatchdogSweep({ env: TEST_ENV });
    expect(firstSweep).toEqual({ draftRemindersSent: 1, overdueSlotsReleased: 0, brandNudgesSent: 1 });

    // Re-running 2h later produces ZERO duplicate reminder or nudge spam!
    vi.setSystemTime(new Date(tReminder.getTime() + 2 * 3_600_000));
    const repeatSweep = await runWatchdogSweep({ env: TEST_ENV });
    expect(repeatSweep).toEqual({ draftRemindersSent: 0, overdueSlotsReleased: 0, brandNudgesSent: 0 });
    expect(await NotificationModel.countDocuments({ userId: regA.body.user._id, type: "draft" })).toBe(1);

    // Advance past 72h overdue grace (T0 + 8d + 1h) AND >72h after lastBrandNudgeAt -> releases collabA slot + nudges collabB again!
    const orgBeforeRelease = await OrganizationModel.findById(orgId);
    vi.setSystemTime(new Date(t0.getTime() + (8 * 24 + 1) * 3_600_000));
    const releaseSweep = await runWatchdogSweep({ env: TEST_ENV });
    expect(releaseSweep.overdueSlotsReleased).toBe(1);
    expect(releaseSweep.brandNudgesSent).toBe(1);

    const releasedA = await CollaborationModel.findById(collabAId);
    expect(releasedA?.status).toBe("RELEASED");
    expect((await InvoiceModel.findOne({ collaborationId: collabAId }))?.status).toBe("VOID");

    const updatedCmp = await CampaignModel.findById(campaignId);
    expect(updatedCmp?.slotsFilled).toBe(1); // reopened from 2 -> 1
    expect(updatedCmp?.budgetCommitted).toBe(1_500_000);

    const orgAfterRelease = await OrganizationModel.findById(orgId);
    expect(orgAfterRelease!.walletBalance).toBe(orgBeforeRelease!.walletBalance + 1_500_000);
    expect(orgAfterRelease!.lockedBalance).toBe(1_500_000);
  });
});
