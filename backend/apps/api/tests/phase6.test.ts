import fs from "fs";
import os from "os";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { registerRealtimePublisher, type RealtimeDispatchPayload } from "../src/integrations/realtime";
import type { R2Service } from "../src/integrations/r2";
import { NotificationModel, syncAllModelIndexes } from "../src/models";
import {
  buildMediaJobId,
  type MediaJobData,
  type MediaQueueDispatcher
} from "../src/queues/media.queue";
import { ensureFfmpegBinaries, processMediaJob } from "../src/workers/media.worker";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "http://localhost:4000",
  JWT_SECRET: "phase6-draft-review-secret-16-chars",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase6_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379",
  MAX_UPLOAD_MB: "5"
});

async function generateFixtureMp4(durationSec = 1.5): Promise<Buffer> {
  ensureFfmpegBinaries();
  const tmpFile = path.join(os.tmpdir(), `verve-fixture-${Date.now()}.mp4`);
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
      return {
        key,
        uploadUrl: `https://r2.test/put/${encodeURIComponent(key)}`,
        publicUrl: `https://r2.test/${key}`
      };
    },
    async presignUpload({ key }) {
      return `https://r2.test/put/${encodeURIComponent(key)}?X-Amz-Signature=mockput`;
    },
    async presignDownload({ key }) {
      return `https://r2.test/get/${encodeURIComponent(key)}?X-Amz-Signature=mockget`;
    },
    async headObject(key) {
      const entry = objects.get(key);
      if (!entry) return { exists: false };
      return {
        exists: true,
        contentLength: entry.data.byteLength,
        contentType: entry.contentType
      };
    },
    async downloadToFile(key, destPath) {
      const entry = objects.get(key);
      if (!entry) {
        throw new Error(`Missing test R2 key: ${key}`);
      }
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

describe("Phase 6: Direct-to-R2 Video Uploads, FFmpeg Transcoding & Review Studio", () => {
  const r2Store = createInMemoryR2Store();
  const queuedJobs: MediaJobData[] = [];
  const mediaQueue: MediaQueueDispatcher = {
    async enqueueTranscode(data) {
      queuedJobs.push(data);
      return { jobId: buildMediaJobId(data.collaborationId, data.version) };
    },
    async close() {
      // No-op test queue
    }
  };

  const app = createApp({
    env: TEST_ENV,
    r2Service: r2Store.service,
    mediaQueue
  });

  let fixtureMp4: Buffer;

  beforeAll(async () => {
    await mongoose.connect(TEST_ENV.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();
    fixtureMp4 = await generateFixtureMp4(1.5);
  }, 30_000);

  afterAll(async () => {
    registerRealtimePublisher(null);
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  it(
    "Steps 6.1–6.4: presigns MP4 uploads, enforces R2 HeadObject check, transcodes 720p preview & thumb via FFmpeg, manages timeline comments, and enforces request-changes/approve on latest version only",
    async () => {
      const realtimeEvents: RealtimeDispatchPayload[] = [];
      registerRealtimePublisher((evt) => realtimeEvents.push(evt));

      // 1. Setup Brand Owner, Campaign Manager, Finance Reviewer, Rival Brand & Two Creators
      const ownerAgent = request.agent(app);
      const ownerReg = await ownerAgent.post("/api/v1/auth/register").send({
        accountType: "BRAND",
        name: "Arun Owner",
        email: "arun.p6@brand.co",
        password: "Password@123",
        orgName: "SkinCare Phase6",
        productCategory: "Skincare"
      });
      const orgId = ownerReg.body.organization._id as string;

      const mgrInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
        email: "mgr.p6@brand.co",
        role: "CAMPAIGN_MANAGER"
      });
      const finInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
        email: "fin.p6@brand.co",
        role: "FINANCE_REVIEWER"
      });

      const mgrAgent = request.agent(app);
      await mgrAgent
        .post(`/api/v1/invites/${mgrInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
        .send({ mode: "new_user", name: "Riya Reviewer", password: "Password@123" })
        .expect(200);

      const finAgent = request.agent(app);
      await finAgent
        .post(`/api/v1/invites/${finInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
        .send({ mode: "new_user", name: "Vikram Finance", password: "Password@123" })
        .expect(200);

      const rivalBrand = request.agent(app);
      await rivalBrand.post("/api/v1/auth/register").send({
        accountType: "BRAND",
        name: "Rival",
        email: "rival.p6@brand.co",
        password: "Password@123",
        orgName: "Rival Phase6"
      });

      const creatorAgent = request.agent(app);
      const creatorReg = await creatorAgent.post("/api/v1/auth/register").send({
        accountType: "CREATOR",
        name: "Aarchi Bhabhor",
        email: "aarchi.p6@creator.in",
        password: "Password@123",
        handle: "@aarchip6",
        primaryNiche: "Skincare"
      });
      const creatorId = creatorReg.body.user._id as string;

      const otherCreator = request.agent(app);
      await otherCreator.post("/api/v1/auth/register").send({
        accountType: "CREATOR",
        name: "Other Creator",
        email: "other.p6@creator.in",
        password: "Password@123",
        handle: "@otherp6",
        primaryNiche: "Skincare"
      });

      // Deposit funds, create & publish 2 campaigns (1 accepted, 1 still APPLIED)
      await ownerAgent
        .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
        .send({ amountPaise: 10_000_000 })
        .expect(201);

      const cmpPayload = {
        title: "Dewy Gel Launch",
        productCategory: "Skincare",
        targetAudience: "Gen Z",
        niches: ["Skincare"],
        briefMarkdown: "## Texture close-up + daylight wear test",
        deliverables: [{ type: "REEL", count: 1 }],
        requiredTags: { mentions: ["@skincare"], hashtags: ["#ad"] },
        compensationType: "FIXED",
        payoutPerCreator: 1_500_000,
        targetUrl: "https://skincare.co/dewy",
        liveDurationDays: 3,
        draftTurnaroundDays: 5,
        applicationDeadline: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        slots: 2,
        budgetTotal: 3_000_000
      };

      const cmp1 = await mgrAgent.post("/api/v1/campaigns").send(cmpPayload);
      const cmp1Id = cmp1.body.campaign._id as string;
      await mgrAgent.post(`/api/v1/campaigns/${cmp1Id}/publish`).expect(200);

      const pitch = {
        pitch: "Excited to showcase the dewy gel texture in natural daylight.",
        selectedPlatform: "INSTAGRAM",
        contentFormat: "Reel",
        proposedTurnaroundDays: 4,
        publishWindow: "Within 48h",
        shippingPreference: "HAVE_PRODUCT",
        ratePreference: "ACCEPT_OFFER",
        usageRightsAccepted: true,
        complianceConfirmed: true
      };

      // Creator 1 accepted on cmp1; Creator 2 left APPLIED on cmp1
      const app1 = await creatorAgent.post(`/api/v1/campaigns/${cmp1Id}/apply`).send(pitch).expect(201);
      const collabId = app1.body.collaboration.id as string;

      const app2 = await otherCreator.post(`/api/v1/campaigns/${cmp1Id}/apply`).send(pitch).expect(201);
      const appliedOnlyCollabId = app2.body.collaboration.id as string;

      await mgrAgent.post(`/api/v1/collaborations/${collabId}/accept`).expect(200);

      // Step 6.1 Validation checks:
      // Wrong role, wrong owner, APPLIED state, non-MP4, oversized file
      await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "v1.mp4", contentType: "video/mp4", sizeBytes: 1024 })
        .expect(403);
      await otherCreator
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "v1.mp4", contentType: "video/mp4", sizeBytes: 1024 })
        .expect(403);
      await otherCreator
        .post(`/api/v1/collaborations/${appliedOnlyCollabId}/drafts/upload-url`)
        .send({ filename: "v1.mp4", contentType: "video/mp4", sizeBytes: 1024 })
        .expect(409);
      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "v1.mov", contentType: "video/mp4", sizeBytes: 1024 })
        .expect(400);
      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "v1.mp4", contentType: "video/quicktime", sizeBytes: 1024 })
        .expect(400);
      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "v1.mp4", contentType: "video/mp4", sizeBytes: 6 * 1024 * 1024 })
        .expect(400);

      // Presign Draft v1
      const up1 = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "dewy-gel-v1.mp4", contentType: "video/mp4", sizeBytes: fixtureMp4.byteLength });
      expect(up1.status).toBe(200);
      expect(up1.body.version).toBe(1);
      expect(up1.body.uploadUrl).toContain("X-Amz-Signature=");
      const v1Key = up1.body.key as string;

      // Calling complete before R2 upload fails cleanly (400 DRAFT_UPLOAD_NOT_FOUND)
      const missingRes = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/complete`)
        .expect(400);
      expect(missingRes.body.error.code).toBe("DRAFT_UPLOAD_NOT_FOUND");
      expect(queuedJobs).toHaveLength(0);

      // Simulate client PUT of real fixture .mp4 into R2
      r2Store.objects.set(v1Key, { data: fixtureMp4, contentType: "video/mp4" });

      const comp1 = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/complete`)
        .expect(202);
      expect(comp1.body.processingStatus).toBe("PROCESSING");
      expect(queuedJobs).toHaveLength(1);

      // Step 6.2: Execute BullMQ media worker on real FFmpeg fixture
      realtimeEvents.length = 0;
      const workerResult1 = await processMediaJob(queuedJobs[0]!, {
        r2: r2Store.service,
        env: TEST_ENV
      });

      expect(workerResult1.skipped).toBeUndefined();
      expect(workerResult1.durationSec).toBeGreaterThan(1);
      expect(workerResult1.fps).toBe(30);
      expect(workerResult1.previewKey).toMatch(/^processed\/.*-preview\.mp4$/);
      expect(workerResult1.thumbKey).toMatch(/^processed\/.*-thumb\.jpg$/);

      // Raw file deleted from R2; processed preview MP4 & valid JPEG stored in R2
      expect(r2Store.objects.has(v1Key)).toBe(false);
      const previewObj = r2Store.objects.get(workerResult1.previewKey!);
      const thumbObj = r2Store.objects.get(workerResult1.thumbKey!);
      expect(previewObj?.data.byteLength).toBeGreaterThan(500);
      expect(thumbObj?.data[0]).toBe(0xff);
      expect(thumbObj?.data[1]).toBe(0xd8); // JPEG SOI marker

      // Worker transitioned ACCEPTED -> DRAFT_SUBMITTED & emitted draft.processed
      expect(realtimeEvents.some((e) => e.event === "draft.processed")).toBe(true);

      // Idempotent duplicate job delivery is a safe no-op
      const dupWorkerResult = await processMediaJob(queuedJobs[0]!, {
        r2: r2Store.service,
        env: TEST_ENV
      });
      expect(dupWorkerResult.skipped).toBe(true);

      // Step 6.3: Playback & Timeline Comments
      // Cross-tenant 403 isolation
      await otherCreator.get(`/api/v1/collaborations/${collabId}/drafts/1`).expect(403);
      await rivalBrand.get(`/api/v1/collaborations/${collabId}/drafts/1`).expect(403);

      // Request changes blocked with 0 comments (400 COMMENTS_REQUIRED)
      const zeroCommentReject = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/request-changes`)
        .expect(400);
      expect(zeroCommentReject.body.error.code).toBe("COMMENTS_REQUIRED");

      // Creator & Finance Reviewer cannot write/resolve/delete comments (403)
      await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 0.5, text: "Creator should not comment" })
        .expect(403);
      await finAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 0.5, text: "Finance should not comment" })
        .expect(403);

      // Brand adds out-of-order comments -> GET returns sorted ascending by timestampSec
      const c1 = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 1.25, text: "Show SPF label clearly" })
        .expect(201);
      const c2 = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 0.35, text: "Brighten opening frame" })
        .expect(201);
      const c3 = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 0.9, text: "Delete me test comment" })
        .expect(201);

      await mgrAgent
        .patch(`/api/v1/collaborations/${collabId}/drafts/1/comments/${c1.body.comment.id}`)
        .send({ text: "Show bottle label clearly at close-up", resolved: true })
        .expect(200);

      await mgrAgent
        .delete(`/api/v1/collaborations/${collabId}/drafts/1/comments/${c3.body.comment.id}`)
        .expect(200);

      const playV1 = await creatorAgent
        .get(`/api/v1/collaborations/${collabId}/drafts/1`)
        .expect(200);
      expect(playV1.body.collaborationStatus).toBe("DRAFT_SUBMITTED");
      expect(playV1.body.isLatestVersion).toBe(true);
      expect(playV1.body.draft.previewUrl).toContain("X-Amz-Signature=mockget");
      expect(playV1.body.draft.thumbUrl).toContain("X-Amz-Signature=mockget");
      expect(playV1.body.draft.comments.map((c: { timestampSec: number }) => c.timestampSec)).toEqual([
        0.35,
        1.25
      ]);

      const unresolvedOnly = await creatorAgent
        .get(`/api/v1/collaborations/${collabId}/drafts/1?unresolved=true`)
        .expect(200);
      expect(unresolvedOnly.body.draft.comments).toHaveLength(1);
      expect(unresolvedOnly.body.draft.comments[0].id).toBe(c2.body.comment.id);

      // Step 6.4: Request changes on v1 -> CHANGES_REQUESTED
      await finAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/request-changes`)
        .expect(403);

      const rc1 = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/request-changes`)
        .expect(200);
      expect(rc1.body.collaboration.status).toBe("CHANGES_REQUESTED");

      // Creator uploads v2 -> uploaded -> worker transcodes -> DRAFT_SUBMITTED
      const up2 = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "dewy-gel-v2.mp4", contentType: "video/mp4", sizeBytes: fixtureMp4.byteLength })
        .expect(200);
      expect(up2.body.version).toBe(2);
      const v2Key = up2.body.key as string;
      r2Store.objects.set(v2Key, { data: fixtureMp4, contentType: "video/mp4" });

      await creatorAgent.post(`/api/v1/collaborations/${collabId}/drafts/2/complete`).expect(202);
      await processMediaJob(queuedJobs[1]!, { r2: r2Store.service, env: TEST_ENV });

      // Older v1 is strictly locked read-only once v2 exists (409 DRAFT_VERSION_LOCKED)
      const staleApprove = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/approve`)
        .expect(409);
      expect(staleApprove.body.error.code).toBe("DRAFT_VERSION_LOCKED");

      await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/1/comments`)
        .send({ timestampSec: 0.4, text: "Stale comment" })
        .expect(409);

      const readOldV1 = await mgrAgent.get(`/api/v1/collaborations/${collabId}/drafts/1`).expect(200);
      expect(readOldV1.body.isLatestVersion).toBe(false);
      expect(readOldV1.body.draft.comments).toHaveLength(2);

      // Finance & Creator cannot approve (403); Campaign Manager approves latest v2 -> APPROVED_TO_POST
      await finAgent.post(`/api/v1/collaborations/${collabId}/drafts/2/approve`).expect(403);
      await creatorAgent.post(`/api/v1/collaborations/${collabId}/drafts/2/approve`).expect(403);

      const appV2 = await mgrAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/2/approve`)
        .expect(200);
      expect(appV2.body.collaboration.status).toBe("APPROVED_TO_POST");
      expect(appV2.body.decision).toBe("APPROVED");

      // Re-approving fails 409 INVALID_TRANSITION
      await mgrAgent.post(`/api/v1/collaborations/${collabId}/drafts/2/approve`).expect(409);

      // Creator received both revision & approval notifications
      const creatorNotifs = await NotificationModel.find({
        userId: new mongoose.Types.ObjectId(creatorId)
      });
      const types = creatorNotifs.map((n) => n.type);
      expect(types).toContain("revision");
      expect(types).toContain("draft");

      // Failure recovery test: final attempt failure sets FAILED and preserves raw R2 object
      const upFail = await creatorAgent
        .post(`/api/v1/collaborations/${collabId}/drafts/upload-url`)
        .send({ filename: "bad.mp4", contentType: "video/mp4", sizeBytes: 100 });
      // Wait: collab is APPROVED_TO_POST now so upload-url is blocked (409)! Verify that directly:
      expect(upFail.status).toBe(409);

      // Verify final attempt failure branch via a second accepted collab
      await mgrAgent.post(`/api/v1/collaborations/${appliedOnlyCollabId}/accept`).expect(200);
      const upFailAccepted = await otherCreator
        .post(`/api/v1/collaborations/${appliedOnlyCollabId}/drafts/upload-url`)
        .send({ filename: "corrupt.mp4", contentType: "video/mp4", sizeBytes: 128 })
        .expect(200);
      const corruptKey = upFailAccepted.body.key as string;
      r2Store.objects.set(corruptKey, { data: Buffer.from("not-an-mp4"), contentType: "video/mp4" });
      await otherCreator
        .post(`/api/v1/collaborations/${appliedOnlyCollabId}/drafts/1/complete`)
        .expect(202);

      await expect(
        processMediaJob(queuedJobs[queuedJobs.length - 1]!, {
          r2: r2Store.service,
          env: TEST_ENV,
          isFinalAttempt: true
        })
      ).rejects.toThrow();

      // Raw corrupt object retained on FAILED for inspection per PRD §9.4
      expect(r2Store.objects.has(corruptKey)).toBe(true);
      const failedDraftView = await otherCreator
        .get(`/api/v1/collaborations/${appliedOnlyCollabId}/drafts/1`)
        .expect(200);
      expect(failedDraftView.body.draft.processingStatus).toBe("FAILED");
    },
    30_000
  );
});
