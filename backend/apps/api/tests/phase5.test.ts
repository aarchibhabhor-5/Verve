import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSITIONS,
  COLLABORATION_STATUSES,
  type CollaborationStatus
} from "@verve/shared";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { registerRealtimePublisher, type RealtimeDispatchPayload } from "../src/integrations/realtime";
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
import {
  InvalidTransitionError,
  transitionCollaboration
} from "../src/modules/collaborations/collaboration.service";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "http://localhost:4000",
  JWT_SECRET: "phase5-collab-secret-at-least-16-chars",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase5_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379",
  TDS_RATE: "0.10"
});

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 86_400_000).toISOString();
}

describe("Phase 5: Collaboration State Machine, Applications, Screening & Escrow-Locking Accept", () => {
  const app = createApp({ env: TEST_ENV });

  beforeAll(async () => {
    await mongoose.connect(TEST_ENV.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();
  });

  afterAll(async () => {
    registerRealtimePublisher(null);
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  it("Step 5.1: enforces every valid and invalid pair across the entire 10x10 collaboration transition matrix", async () => {
    const capturedEvents: RealtimeDispatchPayload[] = [];
    registerRealtimePublisher((payload) => capturedEvents.push(payload));

    const orgId = new mongoose.Types.ObjectId();
    const campaignId = new mongoose.Types.ObjectId();
    const creatorId = new mongoose.Types.ObjectId();
    const actorId = new mongoose.Types.ObjectId();

    for (const fromStatus of COLLABORATION_STATUSES) {
      const allowedTargets = ALLOWED_TRANSITIONS[fromStatus];

      for (const toStatus of COLLABORATION_STATUSES) {
        const collab = await CollaborationModel.create({
          campaignId,
          creatorId: new mongoose.Types.ObjectId(),
          orgId,
          pitch: "Matrix test campaign pitch meeting minimum length.",
          selectedPlatform: "YOUTUBE",
          contentFormat: "YouTube Short",
          proposedTurnaroundDays: 3,
          publishWindow: "Within 48h",
          shippingPreference: "NEED_PRODUCT",
          ratePreference: "ACCEPT_OFFER",
          usageRightsAccepted: true,
          complianceConfirmed: true,
          status: fromStatus,
          auditTrail: []
        });

        const isAllowed = allowedTargets.includes(toStatus);
        if (isAllowed) {
          capturedEvents.length = 0;
          const res = await transitionCollaboration({
            collaborationId: collab._id,
            toStatus,
            actorId,
            detail: `Matrix transition ${fromStatus} -> ${toStatus}`
          });

          expect(res.fromStatus).toBe(fromStatus);
          expect(res.collaboration.status).toBe(toStatus);
          expect(res.collaboration.auditTrail).toHaveLength(1);
          expect(res.collaboration.auditTrail[0]?.fromStatus).toBe(fromStatus);
          expect(res.collaboration.auditTrail[0]?.toStatus).toBe(toStatus);
          expect(
            capturedEvents.some(
              (e) =>
                e.event === "collaboration.updated" &&
                e.data.fromStatus === fromStatus &&
                e.data.toStatus === toStatus
            )
          ).toBe(true);
        } else {
          await expect(
            transitionCollaboration({
              collaborationId: collab._id,
              toStatus,
              actorId,
              detail: `Disallowed transition ${fromStatus} -> ${toStatus}`
            })
          ).rejects.toBeInstanceOf(InvalidTransitionError);

          try {
            await transitionCollaboration({
              collaborationId: collab._id,
              toStatus,
              actorId,
              detail: `Disallowed transition ${fromStatus} -> ${toStatus}`
            });
          } catch (err) {
            expect(err).toBeInstanceOf(InvalidTransitionError);
            expect((err as InvalidTransitionError).statusCode).toBe(409);
          }

          const unchanged = await CollaborationModel.findById(collab._id);
          expect(unchanged?.status).toBe(fromStatus);
          expect(unchanged?.auditTrail).toHaveLength(0);
        }
      }
    }

    // Confirm creatorId import used cleanly & compiler satisfied
    expect(creatorId).toBeInstanceOf(mongoose.Types.ObjectId);
    registerRealtimePublisher(null);
  });

  it("Step 5.2: submits full 10-spec Creator applications, prevents duplicates, updates appliedByMe, and enforces role-scoped reads", async () => {
    const brandAgent = request.agent(app);
    const brandReg = await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Meera Brand",
      email: "meera.p5@brand.co",
      password: "Password@123",
      orgName: "Botanics Phase5",
      productCategory: "Skincare"
    });
    expect(brandReg.status).toBe(201);

    const otherBrandAgent = request.agent(app);
    await otherBrandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Rival Brand",
      email: "rival.p5@brand.co",
      password: "Password@123",
      orgName: "Rival Org",
      productCategory: "Tech"
    });

    const draftCmp = await brandAgent.post("/api/v1/campaigns").send({
      title: "Draft Serum Not Open",
      productCategory: "Skincare",
      targetAudience: "All",
      niches: ["Skincare"],
      briefMarkdown: "## Draft brief only",
      deliverables: [{ type: "REEL", count: 1 }],
      requiredTags: { mentions: ["@botanics"], hashtags: ["#ad"] },
      compensationType: "FIXED",
      payoutPerCreator: 1_000_000,
      targetUrl: "https://botanics.in/draft",
      liveDurationDays: 3,
      draftTurnaroundDays: 5,
      applicationDeadline: futureIso(10),
      slots: 2,
      budgetTotal: 2_000_000
    });
    const draftCmpId = draftCmp.body.campaign._id as string;

    const openCmp = await brandAgent.post("/api/v1/campaigns").send({
      title: "Vitamin C Morning Drops",
      productCategory: "Skincare",
      targetAudience: "Women 18-32",
      niches: ["Skincare", "Lifestyle"],
      briefMarkdown: "## 30s sunlight serum texture demo",
      deliverables: [{ type: "SHORT", count: 1 }],
      requiredTags: { mentions: ["@botanics"], hashtags: ["#ad", "#VitCDrops"] },
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_200_000,
      cpcRate: 200,
      maxBonusPerCreator: 400_000,
      targetUrl: "https://botanics.in/vitc",
      liveDurationDays: 3,
      draftTurnaroundDays: 4,
      applicationDeadline: futureIso(10),
      slots: 3,
      budgetTotal: 4_800_000
    });
    const openCmpId = openCmp.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${openCmpId}/publish`).expect(200);

    const creator1Agent = request.agent(app);
    await creator1Agent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Ananya Creator",
      email: "ananya.p5@creator.in",
      password: "Password@123",
      handle: "@ananyacreates",
      primaryNiche: "Skincare"
    });

    const creator2Agent = request.agent(app);
    await creator2Agent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Kabir Creator",
      email: "kabir.p5@creator.in",
      password: "Password@123",
      handle: "@kabirtech",
      primaryNiche: "Tech"
    });

    const validSpecPayload = {
      pitch: "I shoot daily natural-light morning skincare routines with close-up texture B-roll.",
      selectedPlatform: "YOUTUBE (@ananyacreates · 148K Shorts)",
      contentFormat: "Daylight Routine & Hook",
      proposedTurnaroundDays: 4,
      publishWindow: "Within 48h of Draft Approval",
      featuredClipId: "clip-monsoon-routine-01",
      shippingPreference: "NEED_PRODUCT",
      ratePreference: "COUNTER_QUOTE",
      counterQuotePaise: 1_400_000,
      usageRightsAccepted: true,
      complianceConfirmed: true
    };

    // Brand cannot apply as creator (403)
    await brandAgent.post(`/api/v1/campaigns/${openCmpId}/apply`).send(validSpecPayload).expect(403);

    // Creator cannot apply to DRAFT campaign (409)
    await creator1Agent
      .post(`/api/v1/campaigns/${draftCmpId}/apply`)
      .send(validSpecPayload)
      .expect(409);

    // Counter quote without counterQuotePaise fails Zod validation (400)
    await creator1Agent
      .post(`/api/v1/campaigns/${openCmpId}/apply`)
      .send({
        ...validSpecPayload,
        counterQuotePaise: undefined
      })
      .expect(400);

    // Before apply: appliedByMe is false in marketplace
    const mktBefore = await creator1Agent.get("/api/v1/marketplace/campaigns?niche=Skincare");
    expect(mktBefore.status).toBe(200);
    const matchBefore = mktBefore.body.items.find((i: { id: string }) => i.id === openCmpId);
    expect(matchBefore.appliedByMe).toBe(false);

    // Valid apply persists all 10 specification fields
    const applyRes = await creator1Agent
      .post(`/api/v1/campaigns/${openCmpId}/apply`)
      .send(validSpecPayload);
    expect(applyRes.status).toBe(201);
    const collab = applyRes.body.collaboration;
    expect(collab.status).toBe("APPLIED");
    expect(collab.selectedPlatform).toBe(validSpecPayload.selectedPlatform);
    expect(collab.counterQuotePaise).toBe(1_400_000);
    expect(collab.shippingPreference).toBe("NEED_PRODUCT");
    expect(collab.complianceConfirmed).toBe(true);
    expect(collab.auditTrail).toHaveLength(1);

    // Duplicate application blocked (409)
    await creator1Agent
      .post(`/api/v1/campaigns/${openCmpId}/apply`)
      .send(validSpecPayload)
      .expect(409);

    // After apply: appliedByMe flips true & applicantCount increments
    const mktAfter = await creator1Agent.get("/api/v1/marketplace/campaigns?niche=Skincare");
    const matchAfter = mktAfter.body.items.find((i: { id: string }) => i.id === openCmpId);
    expect(matchAfter.appliedByMe).toBe(true);

    const updatedCmp = await CampaignModel.findById(openCmpId);
    expect(updatedCmp?.applicantCount).toBe(1);

    // GET /creator/collaborations returns creator's deals without conversionKey
    const listRes = await creator1Agent.get("/api/v1/creator/collaborations");
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].milestoneLabel).toBe("Applied");
    expect(listRes.body.items[0].campaign.conversionKey).toBeUndefined();

    // Role-scoped GET /collaborations/:id isolation
    const creator1View = await creator1Agent.get(`/api/v1/collaborations/${collab.id}`);
    expect(creator1View.status).toBe(200);
    expect(creator1View.body.collaboration.lastBrandNudgeAt).toBeUndefined();

    await creator2Agent.get(`/api/v1/collaborations/${collab.id}`).expect(403);
    await otherBrandAgent.get(`/api/v1/collaborations/${collab.id}`).expect(403);

    const brandView = await brandAgent.get(`/api/v1/collaborations/${collab.id}`);
    expect(brandView.status).toBe(200);
    expect(brandView.body.collaboration.creator.payoutDetails).toBeUndefined();
    expect(brandView.body.collaboration.counterQuotePaise).toBe(1_400_000);
  });

  it("Step 5.3: screens applicants by tier/niche/reliability, enforces wallet sufficiency & atomic concurrent slot locks, rejects & serves public profiles", async () => {
    const realtimeEvents: RealtimeDispatchPayload[] = [];
    registerRealtimePublisher((payload) => realtimeEvents.push(payload));

    const ownerAgent = request.agent(app);
    const regOwner = await ownerAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Arun Brand",
      email: "arun.p5@skincare.co",
      password: "Password@123",
      orgName: "SkinCare Phase5",
      productCategory: "Skincare"
    });
    const orgId = regOwner.body.organization._id as string;

    // Invite Campaign Manager and Finance Reviewer
    const mgrInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "mgr.p5@skincare.co",
      role: "CAMPAIGN_MANAGER"
    });
    const finInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "fin.p5@skincare.co",
      role: "FINANCE_REVIEWER"
    });

    const mgrAgent = request.agent(app);
    await mgrAgent
      .post(`/api/v1/invites/${mgrInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Riya Manager", password: "Password@123" })
      .expect(200);

    const finAgent = request.agent(app);
    await finAgent
      .post(`/api/v1/invites/${finInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Vikram Finance", password: "Password@123" })
      .expect(200);

    // Create 1-slot campaign: payout 1,000,000 + bonus 200,000 => 1,200,000 lock per creator
    const cmpRes = await mgrAgent.post("/api/v1/campaigns").send({
      title: "Barrier Repair Mist",
      productCategory: "Skincare",
      targetAudience: "Gen-Z Skincare",
      niches: ["Skincare"],
      briefMarkdown: "## Hydration mist morning wear test",
      deliverables: [{ type: "REEL", count: 1 }],
      requiredTags: { mentions: ["@skincareco"], hashtags: ["#ad"] },
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_000_000,
      cpcRate: 100,
      maxBonusPerCreator: 200_000,
      targetUrl: "https://skincare.co/mist",
      liveDurationDays: 3,
      draftTurnaroundDays: 5,
      applicationDeadline: futureIso(10),
      slots: 1,
      budgetTotal: 1_200_000
    });
    expect(cmpRes.status).toBe(201);
    const campaignId = cmpRes.body.campaign._id as string;
    await mgrAgent.post(`/api/v1/campaigns/${campaignId}/publish`).expect(200);

    // Register 3 creators across NANO / MICRO / MID tiers + distinct niches & reliability
    const nanoAgent = request.agent(app);
    const nanoReg = await nanoAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Nano Fit",
      email: "nano.p5@creators.in",
      password: "Password@123",
      handle: "@nanofit",
      primaryNiche: "Fitness"
    });
    const nanoId = nanoReg.body.user._id as string;

    const microAgent = request.agent(app);
    const microReg = await microAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Aarchi Bhabhor",
      email: "aarchi.p5@creators.in",
      password: "Password@123",
      handle: "@aarchicreates",
      primaryNiche: "Skincare"
    });
    const microId = microReg.body.user._id as string;

    const midAgent = request.agent(app);
    const midReg = await midAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Mid Skin",
      email: "mid.p5@creators.in",
      password: "Password@123",
      handle: "@midskin",
      primaryNiche: "Skincare"
    });
    const midId = midReg.body.user._id as string;

    // Seed creator handles, metrics, audience splits, and masked payout secrets
    await UserModel.findByIdAndUpdate(nanoId, {
      $set: {
        "creatorProfile.niches": ["Fitness"],
        "creatorProfile.reliabilityScore": 99,
        "creatorProfile.handles": [
          { platform: "INSTAGRAM", handle: "@nanofit", followers: 6_500, engagementRate: 8.2, verified: true }
        ]
      }
    });
    await UserModel.findByIdAndUpdate(microId, {
      $set: {
        "creatorProfile.tagline": "Mumbai Skincare & Lifestyle Creator",
        "creatorProfile.niches": ["Skincare", "Lifestyle"],
        "creatorProfile.reliabilityScore": 98,
        "creatorProfile.audience": {
          topCities: ["Mumbai (28%)", "Bengaluru (21%)"],
          ageSplit: ["18-24 (48%)", "25-34 (41%)"],
          genderSplit: ["68% Female", "32% Male"]
        },
        "creatorProfile.handles": [
          { platform: "YOUTUBE", handle: "@aarchicreates", followers: 32_000, engagementRate: 6.4, verified: true }
        ],
        "creatorProfile.payoutDetails": {
          method: "UPI",
          upiId: "aarchisecret@okicici",
          panMasked: "ABCDE1234F"
        }
      }
    });
    await UserModel.findByIdAndUpdate(midId, {
      $set: {
        "creatorProfile.niches": ["Skincare"],
        "creatorProfile.reliabilityScore": 84,
        "creatorProfile.handles": [
          { platform: "INSTAGRAM", handle: "@midskin", followers: 72_000, engagementRate: 3.1, verified: true }
        ]
      }
    });

    const basePitch = {
      pitch: "Detailed skincare showcase pitch for the barrier mist brief.",
      selectedPlatform: "YOUTUBE",
      contentFormat: "Honest Product Review",
      proposedTurnaroundDays: 3,
      publishWindow: "Within 48h",
      shippingPreference: "HAVE_PRODUCT",
      ratePreference: "ACCEPT_OFFER",
      usageRightsAccepted: true,
      complianceConfirmed: true
    };

    const nanoApply = await nanoAgent.post(`/api/v1/campaigns/${campaignId}/apply`).send(basePitch);
    const microApply = await microAgent.post(`/api/v1/campaigns/${campaignId}/apply`).send(basePitch);
    const midApply = await midAgent.post(`/api/v1/campaigns/${campaignId}/apply`).send(basePitch);
    const nanoCollabId = nanoApply.body.collaboration.id as string;
    const microCollabId = microApply.body.collaboration.id as string;
    const midCollabId = midApply.body.collaboration.id as string;

    // Public Creator Profile exposes media kit & audience without sensitive payoutDetails/email/password
    const pubProfile = await mgrAgent.get(`/api/v1/creators/${microId}/public-profile`);
    expect(pubProfile.status).toBe(200);
    expect(pubProfile.body.creator.followerTier).toBe("MICRO");
    expect(pubProfile.body.creator.audience.topCities).toEqual(["Mumbai (28%)", "Bengaluru (21%)"]);
    expect(pubProfile.body.creator.payoutDetails).toBeUndefined();
    expect(pubProfile.body.creator.email).toBeUndefined();
    expect(pubProfile.body.creator.passwordHash).toBeUndefined();

    // Screening filters & sorting
    const screenAll = await finAgent.get(`/api/v1/campaigns/${campaignId}/applicants?sort=followers`);
    expect(screenAll.status).toBe(200);
    expect(screenAll.body.items).toHaveLength(3);
    expect(screenAll.body.items[0].creator.id).toBe(midId);

    const screenMicro = await mgrAgent.get(
      `/api/v1/campaigns/${campaignId}/applicants?niche=Skincare&followerTier=MICRO&minEngagement=5&minReliability=90`
    );
    expect(screenMicro.status).toBe(200);
    expect(screenMicro.body.items).toHaveLength(1);
    expect(screenMicro.body.items[0].creator.id).toBe(microId);

    // Role isolation: Finance Reviewer and Creator cannot accept or reject (403)
    await finAgent.post(`/api/v1/collaborations/${microCollabId}/accept`).expect(403);
    await microAgent.post(`/api/v1/collaborations/${microCollabId}/accept`).expect(403);
    await finAgent.post(`/api/v1/collaborations/${nanoCollabId}/reject`).expect(403);

    // Reject applicant (APPLIED -> REJECTED)
    const rejectRes = await mgrAgent
      .post(`/api/v1/collaborations/${nanoCollabId}/reject`)
      .send({ reason: "Niche mismatch for this cycle" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.collaboration.status).toBe("REJECTED");

    // Re-rejecting or accepting rejected applicant fails 409
    await mgrAgent.post(`/api/v1/collaborations/${nanoCollabId}/accept`).expect(409);

    // Insufficient wallet balance -> 400 + atomic rollback (no slot filled, status remains APPLIED, no invoice)
    const emptyAccept = await mgrAgent.post(`/api/v1/collaborations/${microCollabId}/accept`);
    expect(emptyAccept.status).toBe(400);
    expect(emptyAccept.body.error.code).toBe("INSUFFICIENT_FUNDS");

    const cmpAfterFail = await CampaignModel.findById(campaignId);
    expect(cmpAfterFail?.slotsFilled).toBe(0);
    expect(cmpAfterFail?.budgetCommitted).toBe(0);
    const collabAfterFail = await CollaborationModel.findById(microCollabId);
    expect(collabAfterFail?.status).toBe("APPLIED");
    expect(collabAfterFail?.auditTrail).toHaveLength(1);
    expect(await InvoiceModel.countDocuments({ orgId })).toBe(0);

    // Deposit ₹50,000 (5,000,000 paise) into wallet so funds exceed 1 slot lock
    await ownerAgent
      .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
      .send({ amountPaise: 5_000_000 })
      .expect(201);

    // Concurrency guard: simultaneous accepts on a 1-slot campaign cannot oversell slots
    realtimeEvents.length = 0;
    const [raceA, raceB] = await Promise.all([
      mgrAgent.post(`/api/v1/collaborations/${microCollabId}/accept`),
      mgrAgent.post(`/api/v1/collaborations/${midCollabId}/accept`)
    ]);

    const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const winnerRes = raceA.status === 200 ? raceA : raceB;
    const winnerCollabId = raceA.status === 200 ? microCollabId : midCollabId;
    const loserCollabId = raceA.status === 200 ? midCollabId : microCollabId;
    const winnerCreatorId = raceA.status === 200 ? microId : midId;

    expect(winnerRes.body.collaboration.status).toBe("ACCEPTED");
    expect(winnerRes.body.collaboration.escrowLocked).toBe(1_200_000);
    expect(winnerRes.body.invoice.status).toBe("LOCKED");
    expect(winnerRes.body.invoice.tdsRate).toBe(0.1);
    expect(winnerRes.body.invoice.tdsAmount).toBe(100_000);
    expect(winnerRes.body.invoice.netAmount).toBe(900_000);

    const acceptedDate = new Date(winnerRes.body.collaboration.acceptedAt as string);
    const draftDueDate = new Date(winnerRes.body.collaboration.draftDueAt as string);
    expect(Math.round((draftDueDate.getTime() - acceptedDate.getTime()) / 86_400_000)).toBe(5);

    // Verify database state invariants after concurrent race
    const finalCmp = await CampaignModel.findById(campaignId);
    expect(finalCmp?.slotsFilled).toBe(1);
    expect(finalCmp?.budgetCommitted).toBe(1_200_000);

    const loserDoc = await CollaborationModel.findById(loserCollabId);
    expect(loserDoc?.status).toBe("APPLIED");

    const finalOrg = await OrganizationModel.findById(orgId);
    expect(finalOrg?.walletBalance).toBe(3_800_000); // 5,000,000 - 1,200,000
    expect(finalOrg?.lockedBalance).toBe(1_200_000);

    const lockTxCount = await WalletTransactionModel.countDocuments({
      orgId,
      type: "ESCROW_LOCK",
      collaborationId: new mongoose.Types.ObjectId(winnerCollabId)
    });
    expect(lockTxCount).toBe(1);

    const notifs = await NotificationModel.find({
      userId: new mongoose.Types.ObjectId(winnerCreatorId),
      type: "accepted"
    });
    expect(notifs).toHaveLength(1);
    expect(realtimeEvents.some((e) => e.event === "notification.created")).toBe(true);

    // GET /campaigns/:id/collaborations lists accepted deals cleanly
    const cmpCollabs = await mgrAgent.get(
      `/api/v1/campaigns/${campaignId}/collaborations?status=ACCEPTED`
    );
    expect(cmpCollabs.status).toBe(200);
    expect(cmpCollabs.body.items).toHaveLength(1);
    expect(cmpCollabs.body.items[0].id).toBe(winnerCollabId);
    expect(cmpCollabs.body.items[0].invoice.status).toBe("LOCKED");
  });
});
