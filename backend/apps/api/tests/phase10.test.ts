import fs from "fs";
import os from "os";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import type { R2Service } from "../src/integrations/r2";
import {
  CampaignModel,
  CollaborationModel,
  InvoiceModel,
  OrganizationModel,
  syncAllModelIndexes
} from "../src/models";
import { flushClickQueueBatch } from "../src/modules/attribution/attribution.service";
import { createInMemoryAttributionStore } from "../src/modules/attribution/attribution.store";
import { processSettlementJob } from "../src/modules/settlement/settlement.service";
import {
  buildSettlementJobId,
  buildVerifyJobId,
  type LifecycleQueueDispatcher
} from "../src/queues/lifecycle.queues";
import {
  buildMediaJobId,
  type MediaJobData,
  type MediaQueueDispatcher
} from "../src/queues/media.queue";
import { SEED_DEMO_PASSWORD, runSeed } from "../src/scripts/seed";
import { ensureFfmpegBinaries, processMediaJob } from "../src/workers/media.worker";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "https://vrv.io",
  JWT_SECRET: "phase10-e2e-happy-path-secret-32c",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase10_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379",
  MAX_UPLOAD_MB: "10",
  TDS_RATE: "0.10",
  DEMO_MODE: "true"
});

async function generateFixtureMp4(durationSec = 1.2): Promise<Buffer> {
  ensureFfmpegBinaries();
  const tmpFile = path.join(os.tmpdir(), `verve-e2e-fixture-${Date.now()}.mp4`);
  try {
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(`testsrc=duration=${durationSec}:size=640x360:rate=30`)
        .inputFormat("lavfi")
        .videoCodec("libx264")
        .outputOptions(["-pix_fmt", "yuv420p"])
        .noAudio()
        .format("mp4")
        .on("end", () => resolve())
        .on("error", (err) => reject(err))
        .save(tmpFile);
    });
    return await fs.promises.readFile(tmpFile);
  } finally {
    await fs.promises.rm(tmpFile, { force: true }).catch(() => undefined);
  }
}

function createInMemoryR2Store() {
  const objects = new Map<string, { data: Buffer; contentType: string }>();

  const service: R2Service = {
    async presignCoverUpload({ orgId, filename }) {
      const key = `covers/${orgId}/${filename}`;
      return { key, uploadUrl: `https://r2.test/put/${key}`, publicUrl: `https://r2.test/${key}` };
    },
    async presignUpload({ key }) {
      return `https://r2.test/put/${encodeURIComponent(key)}?X-Amz-Signature=mock`;
    },
    async presignDownload({ key }) {
      return `https://r2.test/get/${encodeURIComponent(key)}?X-Amz-Signature=mock`;
    },
    async headObject(key) {
      const entry = objects.get(key);
      return entry
        ? { exists: true, contentLength: entry.data.byteLength, contentType: entry.contentType }
        : { exists: false };
    },
    async downloadToFile(key, destPath) {
      const entry = objects.get(key);
      if (!entry) throw new Error(`Missing test object ${key}`);
      await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
      await fs.promises.writeFile(destPath, entry.data);
    },
    async uploadFile(key, filePath, contentType) {
      const data = await fs.promises.readFile(filePath);
      objects.set(key, { data, contentType });
    },
    async deleteObject(key) {
      objects.delete(key);
    }
  };

  return { objects, service };
}

describe("Phase 10: Complete End-to-End Platform Happy Path & Idempotent Seed Verification", () => {
  const r2Store = createInMemoryR2Store();
  const attributionStore = createInMemoryAttributionStore();
  const enqueuedMediaJobs: MediaJobData[] = [];

  const mockMediaQueue: MediaQueueDispatcher = {
    async enqueueTranscode(data) {
      enqueuedMediaJobs.push(data);
      return { jobId: buildMediaJobId(data.collaborationId, data.version) };
    },
    async close() {}
  };

  const mockLifecycleQueues: LifecycleQueueDispatcher = {
    async enqueueVerification(data) {
      return { jobId: buildVerifyJobId(data.collaborationId, data.dayNumber) };
    },
    async cancelPendingVerifications() {},
    async enqueueSettlement(data) {
      return { jobId: buildSettlementJobId(data.collaborationId) };
    },
    async close() {}
  };

  const app = createApp({
    env: TEST_ENV,
    r2: r2Store.service,
    mediaQueue: mockMediaQueue,
    attributionStore,
    lifecycleQueues: mockLifecycleQueues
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

  it(
    "Step 10.3: executes full E2E happy path from Brand/Creator registration through FFmpeg review, click attribution, live verification, Sec 194J PDF, and creator UPI withdrawal",
    { timeout: 30_000 },
    async () => {
      const brandAgent = request.agent(app);
      const creatorAgent = request.agent(app);

      // 1. Register Brand Owner & Org
      const brandReg = await brandAgent
        .post("/api/v1/auth/register")
        .send({
          accountType: "BRAND",
          name: "E2E Brand Owner",
          email: "e2e.owner@skincare.co",
          password: "StrongPassword123!",
          orgName: "E2E Skincare Co.",
          productCategory: "D2C Skincare"
        })
        .expect(201);
      const orgId = String(brandReg.body.organization._id ?? brandReg.body.organization.id);

      // 2. Deposit INR 1,00,000 into wallet
      const depositRes = await brandAgent
        .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
        .send({ amountPaise: 10_000_000 })
        .expect(201);
      expect(depositRes.body.wallet.availableBalancePaise).toBe(10_000_000);

      // 3. Create & publish Affiliate CPC campaign
      const createCmpRes = await brandAgent
        .post("/api/v1/campaigns")
        .send({
          title: "E2E Barrier Serum Launch",
          productCategory: "D2C Skincare",
          targetAudience: "Urban Skincare Shoppers",
          niches: ["Skincare"],
          briefMarkdown:
            "Film natural daylight morning application and keep #ad pinned for 2 days.",
          deliverables: [{ type: "SHORT", count: 1 }],
          requiredTags: { mentions: ["@e2eskincare"], hashtags: ["#ad", "#E2ESerum"] },
          compensationType: "AFFILIATE_CPC",
          payoutPerCreator: 1_500_000, // ₹15,000
          cpcRate: 300, // ₹3 / unique click
          maxBonusPerCreator: 500_000, // ₹5,000 cap (lock = ₹20,000 = 2,000,000p)
          targetUrl: "https://e2eskincare.co/serum",
          liveDurationDays: 2,
          draftTurnaroundDays: 5,
          applicationDeadline: new Date(Date.now() + 14 * 86_400_000).toISOString(),
          slots: 2,
          budgetTotal: 4_000_000
        })
        .expect(201);
      const campaignId = String(createCmpRes.body.campaign._id);
      const campaignDoc = await CampaignModel.findById(campaignId).select("conversionKey");
      expect(campaignDoc?.conversionKey).toBeTruthy();

      await brandAgent.post(`/api/v1/campaigns/${campaignId}/publish`).expect(200);

      // 4. Register Creator & apply with all 10 specifications
      await creatorAgent
        .post("/api/v1/auth/register")
        .send({
          accountType: "CREATOR",
          name: "E2E Creator",
          email: "e2e.creator@creators.in",
          password: "StrongPassword123!",
          handle: "@e2ecreates",
          primaryNiche: "Skincare"
        })
        .expect(201);

      const applyRes = await creatorAgent
        .post(`/api/v1/campaigns/${campaignId}/apply`)
        .send({
          pitch: "Natural light 45s morning skincare hook tailored to Tier-1 buyers.",
          selectedPlatform: "YOUTUBE",
          contentFormat: "Daylight Routine & Hook",
          proposedTurnaroundDays: 4,
          publishWindow: "Within 48h of approval",
          shippingPreference: "NEED_PRODUCT",
          ratePreference: "ACCEPT_OFFER",
          usageRightsAccepted: true,
          complianceConfirmed: true
        })
        .expect(201);
      const collabId = String(applyRes.body.collaboration.id);

      // 5. Brand accepts creator & verifies atomic escrow lock
      const acceptRes = await brandAgent
        .post(`/api/v1/collaborations/${collabId}/accept`)
        .expect(200);
      expect(acceptRes.body.collaboration.status).toBe("ACCEPTED");
      expect(acceptRes.body.collaboration.escrowLocked).toBe(2_000_000);

      const orgAfterLock = await OrganizationModel.findById(orgId);
      expect(orgAfterLock?.walletBalance).toBe(8_000_000);
      expect(orgAfterLock?.lockedBalance).toBe(2_000_000);

      // 6. Creator uploads Draft v1 MP4 -> FFmpeg transcodes -> Brand requests changes -> v2 approved
      const mp4Fixture = await generateFixtureMp4(1.0);
      const up1 = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "draft-v1.mp4", contentType: "video/mp4", sizeBytes: mp4Fixture.byteLength })
        .expect(200);
      r2Store.objects.set(String(up1.body.key), { data: mp4Fixture, contentType: "video/mp4" });
      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/complete`)
        .expect(202);
      await processMediaJob(enqueuedMediaJobs[0]!, { env: TEST_ENV, r2: r2Store.service });

      await brandAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 0.4, text: "Show full bottle label clearly here." })
        .expect(201);
      await brandAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/request-changes`)
        .expect(200);

      const up2 = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "draft-v2.mp4", contentType: "video/mp4", sizeBytes: mp4Fixture.byteLength })
        .expect(200);
      r2Store.objects.set(String(up2.body.key), { data: mp4Fixture, contentType: "video/mp4" });
      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/2/complete`)
        .expect(202);
      await processMediaJob(enqueuedMediaJobs[1]!, { env: TEST_ENV, r2: r2Store.service });

      const approveRes = await brandAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/2/approve`)
        .expect(200);
      expect(approveRes.body.collaboration.status).toBe("APPROVED_TO_POST");

      // 7. Creator generates tracking link, drives redirect click, records P2 conversion
      const linkRes = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/tracking-link`)
        .expect(200);
      const slug = String(linkRes.body.slug);

      const clickRes = await request(app)
        .get(`/r/${slug}`)
        .set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1")
        .set("X-Forwarded-For", "49.36.88.12")
        .expect(302);
      expect(clickRes.headers.location).toContain("utm_source=verve");
      await flushClickQueueBatch({ store: attributionStore });

      const convRes = await request(app)
        .post("/api/v1/conversions")
        .send({
          slug,
          conversionKey: campaignDoc!.conversionKey,
          orderId: "ORD-E2E-001",
          orderValuePaise: 149_900
        })
        .expect(201);
      expect(convRes.body.accepted).toBe(true);

      // 8. Creator submits compliant Demo Post, completes 2 contracted days, settles, downloads %PDF-1.4, and withdraws
      const demoPost = await creatorAgent
        .post("/api/v1/demo/posts")
        .send({
          title: "Morning Serum Ritual",
          caption: `Loving @e2eskincare #E2ESerum #ad ${linkRes.body.shortUrl}`
        })
        .expect(201);

      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/live-post`)
        .send({ url: demoPost.body.post.url })
        .expect(200);

      await creatorAgent.post(`/api/v1/collaborations/${collabId}/verify-now`).expect(200);
      await creatorAgent.post(`/api/v1/collaborations/${collabId}/verify-now`).expect(200);

      const settled = await processSettlementJob(collabId, {
        env: TEST_ENV,
        r2: r2Store.service,
        attributionStore
      });
      expect(settled.pdfKey).toMatch(/^invoices\/.*\.pdf$/);

      const collabAfterSettle = await CollaborationModel.findById(collabId);
      expect(collabAfterSettle?.status).toBe("COMPLETED");

      const invoice = await InvoiceModel.findOne({ collaborationId: collabId });
      expect(invoice?.status).toBe("UNLOCKED");
      expect(invoice?.clickBonusAmount).toBe(300); // 1 unique click * ₹3
      expect(invoice?.totalAmount).toBe(1_500_300);
      expect(invoice?.tdsAmount).toBe(150_030);
      expect(invoice?.netAmount).toBe(1_350_270);

      // Verify both signed redirect and direct %PDF-1.4 stream modes
      const invoiceId = invoice!._id.toString();
      await creatorAgent.get(`/api/v1/invoices/${invoiceId}/pdf`).expect(302);
      const pdfDownload = await creatorAgent
        .get(`/api/v1/invoices/${invoiceId}/pdf?download=1`)
        .expect(200);
      expect(pdfDownload.headers["content-type"]).toContain("application/pdf");
      expect(Buffer.from(pdfDownload.body).subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");

      // Withdraw UNLOCKED -> PAID
      await creatorAgent
        .post(`/api/v1/creator/payouts/${invoiceId}/withdraw`)
        .expect(200);

      const orgFinal = await OrganizationModel.findById(orgId);
      expect(orgFinal?.lockedBalance).toBe(0);

      const earningsRes = await creatorAgent.get("/api/v1/creator/earnings").expect(200);
      expect(earningsRes.body.totals.paidNetPaise).toBe(1_350_270);
    }
  );

  it(
    "Step 10.1 / 10.3: runs idempotent database seed twice with zero duplicate errors and logs into showcase endpoints",
    async () => {
      const firstRun = await runSeed();
      const secondRun = await runSeed();

      expect(firstRun).toEqual(secondRun);
      expect(secondRun.organizations).toBe(2);
      expect(secondRun.creators).toBe(20);
      expect(secondRun.campaigns).toBe(10);

      const brandDemo = request.agent(app);
      await brandDemo
        .post("/api/v1/auth/login")
        .send({ email: "owner@demo.com", password: SEED_DEMO_PASSWORD })
        .expect(200);

      const brandDash = await brandDemo.get("/api/v1/brand/dashboard").expect(200);
      expect(brandDash.body.organization.name).toBe("SkinCare Co.");

      const creatorDemo = request.agent(app);
      await creatorDemo
        .post("/api/v1/auth/login")
        .send({ email: "creator@demo.com", password: SEED_DEMO_PASSWORD })
        .expect(200);

      const creatorDash = await creatorDemo.get("/api/v1/creator/dashboard").expect(200);
      expect(creatorDash.body.creator.displayName).toBe("Aarchi Bhabhor");

      const market = await creatorDemo.get("/api/v1/marketplace/campaigns").expect(200);
      expect(market.body.items.length).toBeGreaterThanOrEqual(5);

      const inviteRes = await request(app)
        .get("/api/v1/invites/verve-demo-invite-2026")
        .expect(200);
      expect(inviteRes.body.status).toBe("VALID");
    }
  );
});
