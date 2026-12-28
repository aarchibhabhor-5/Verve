import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import {
  ClickEventModel,
  CollaborationModel,
  ConversionEventModel,
  syncAllModelIndexes
} from "../src/models";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "http://localhost:4000",
  JWT_SECRET: "phase4-campaign-secret-at-least-16-chars",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase4_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379"
});

describe("Phase 4 Campaigns, R2 Cover Uploads, Marketplace & Analytics", () => {
  const app = createApp({ env: TEST_ENV });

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

  it("Step 4.1 & 4.2: enforces .jpeg/.jpg/.png <=5MB R2 cover presigns, Campaign CRUD, DRAFT->OPEN->ACTIVE transitions, and role guards", async () => {
    const ownerAgent = request.agent(app);
    const ownerRes = await ownerAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Arun Brand",
      email: "arun.cmp@brand.co",
      password: "Password@123",
      orgName: "SkinCare Co. Phase4"
    });
    const orgId = ownerRes.body.organization._id as string;

    // Invite a Finance Reviewer (read-only on campaigns/analytics, blocked on campaign creation/edits)
    const finInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "fin.cmp@brand.co",
      role: "FINANCE_REVIEWER"
    });
    const finAgent = request.agent(app);
    await finAgent
      .post(`/api/v1/invites/${finInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Fin", password: "Password@123" });

    // Reject .gif, .webp, and >5MB cover upload requests (400)
    expect(
      (
        await ownerAgent.post("/api/v1/campaigns/cover-upload-url").send({
          filename: "product.webp",
          contentType: "image/jpeg",
          sizeBytes: 1024
        })
      ).status
    ).toBe(400);
    expect(
      (
        await ownerAgent.post("/api/v1/campaigns/cover-upload-url").send({
          filename: "product.gif",
          contentType: "image/gif",
          sizeBytes: 1024
        })
      ).status
    ).toBe(400);
    expect(
      (
        await ownerAgent.post("/api/v1/campaigns/cover-upload-url").send({
          filename: "product.png",
          contentType: "image/png",
          sizeBytes: 6 * 1024 * 1024
        })
      ).status
    ).toBe(400);

    // Accept .png/.jpeg/.jpg <= 5MB and return SigV4 presigned URL
    const coverRes = await ownerAgent.post("/api/v1/campaigns/cover-upload-url").send({
      filename: "serum-bottle.png",
      contentType: "image/png",
      sizeBytes: 250_000
    });
    expect(coverRes.status).toBe(200);
    expect(coverRes.body.key).toMatch(new RegExp(`^covers/${orgId}/.*serum-bottle\\.png$`));
    expect(coverRes.body.uploadUrl).toContain("X-Amz-Signature=");

    // FINANCE_REVIEWER blocked from presigning cover or creating campaign (403)
    expect(
      (
        await finAgent.post("/api/v1/campaigns/cover-upload-url").send({
          filename: "serum.jpg",
          contentType: "image/jpeg",
          sizeBytes: 1000
        })
      ).status
    ).toBe(403);

    const validCampaignInput = {
      title: "Glow Hydration Serum",
      productCategory: "D2C Skincare",
      targetAudience: "Urban 18-30 Skincare",
      niches: ["Skincare", "Lifestyle"],
      briefMarkdown: "## Morning skincare texture reel with pin tracking.",
      coverImage: coverRes.body.publicUrl,
      coverKey: coverRes.body.key,
      deliverables: [{ type: "SHORT", count: 1 }],
      requiredTags: { mentions: ["@skincareco"], hashtags: ["#ad", "#GlowSerum"] },
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_500_000,
      cpcRate: 300,
      maxBonusPerCreator: 600_000,
      targetUrl: "https://skincareco.in/glow-serum",
      liveDurationDays: 3,
      draftTurnaroundDays: 5,
      applicationDeadline: "2027-03-01T00:00:00.000Z",
      slots: 5,
      budgetTotal: 10_500_000 // 5 * (1_500_000 + 600_000)
    };

    expect((await finAgent.post("/api/v1/campaigns").send(validCampaignInput)).status).toBe(403);

    const createRes = await ownerAgent.post("/api/v1/campaigns").send(validCampaignInput);
    expect(createRes.status).toBe(201);
    expect(createRes.body.campaign.status).toBe("DRAFT");
    expect(createRes.body.campaign.conversionKey).toBeUndefined();
    const campaignId = createRes.body.campaign._id as string;

    // DRAFT supports full edit (e.g., increasing slots + budget)
    const draftPatch = await ownerAgent.patch(`/api/v1/campaigns/${campaignId}`).send({
      title: "Glow Hydration Serum Summer Edition",
      payoutPerCreator: 1_600_000,
      budgetTotal: 11_000_000 // 5 * (1_600_000 + 600_000)
    });
    expect(draftPatch.status).toBe(200);
    expect(draftPatch.body.campaign.title).toBe("Glow Hydration Serum Summer Edition");

    // Publish DRAFT -> OPEN
    const pubRes = await ownerAgent.post(`/api/v1/campaigns/${campaignId}/publish`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.campaign.status).toBe("OPEN");

    // Re-publishing OPEN fails 409
    expect((await ownerAgent.post(`/api/v1/campaigns/${campaignId}/publish`)).status).toBe(409);

    // OPEN blocks edits to payoutPerCreator (409), permits safe title update
    expect(
      (
        await ownerAgent
          .patch(`/api/v1/campaigns/${campaignId}`)
          .send({ payoutPerCreator: 2_000_000 })
      ).status
    ).toBe(409);
    expect(
      (
        await ownerAgent
          .patch(`/api/v1/campaigns/${campaignId}`)
          .send({ title: "Glow Hydration Serum Updated" })
      ).status
    ).toBe(200);

    // Close applications OPEN -> ACTIVE
    const closeRes = await ownerAgent.post(`/api/v1/campaigns/${campaignId}/close`);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.campaign.status).toBe("ACTIVE");

    // List campaigns with status & search filters (FINANCE_REVIEWER has read access)
    const listRes = await finAgent.get("/api/v1/campaigns?status=ACTIVE&q=Glow");
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
  });

  it("Step 4.3 & 4.4: filters Creator Marketplace (hiding DRAFTs) and aggregates Analytics + daily timeseries", async () => {
    const brandAgent = request.agent(app);
    await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Kopi Owner",
      email: "owner@kopicraft4.in",
      password: "Password@123",
      orgName: "Kopi Craft Co."
    });

    // Draft campaign (must remain hidden from Marketplace)
    const draftCmp = await brandAgent.post("/api/v1/campaigns").send({
      title: "Secret Espresso Draft",
      productCategory: "Food & Coffee",
      targetAudience: "Coffee lovers",
      niches: ["Lifestyle"],
      briefMarkdown: "## Secret draft objective",
      deliverables: [{ type: "REEL", count: 1 }],
      requiredTags: { mentions: ["@kopicraft"], hashtags: ["#ad"] },
      compensationType: "FIXED",
      payoutPerCreator: 2_000_000,
      targetUrl: "https://kopicraft.in/draft",
      liveDurationDays: 4,
      draftTurnaroundDays: 3,
      applicationDeadline: "2027-02-15T00:00:00.000Z",
      slots: 3,
      budgetTotal: 6_000_000
    });
    const draftId = draftCmp.body.campaign._id as string;

    // Open campaign 1 (Lifestyle FIXED)
    const openCoffee = await brandAgent.post("/api/v1/campaigns").send({
      title: "Monsoon Cold Brew Kit",
      productCategory: "Food & Coffee",
      targetAudience: "Creators",
      niches: ["Lifestyle"],
      briefMarkdown: "## ASMR cold brew pour ritual",
      deliverables: [{ type: "REEL", count: 1 }],
      requiredTags: { mentions: ["@kopicraft"], hashtags: ["#ad"] },
      compensationType: "FIXED",
      payoutPerCreator: 2_400_000,
      targetUrl: "https://kopicraft.in/coldbrew",
      liveDurationDays: 5,
      draftTurnaroundDays: 3,
      applicationDeadline: "2027-01-20T00:00:00.000Z",
      slots: 4,
      budgetTotal: 9_600_000
    });
    const openCoffeeId = openCoffee.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${openCoffeeId}/publish`).expect(200);

    // Open campaign 2 (Tech AFFILIATE_CPC)
    const openTech = await brandAgent.post("/api/v1/campaigns").send({
      title: "Studio ANC Headphones",
      productCategory: "Consumer Tech & Audio",
      targetAudience: "Editors",
      niches: ["Tech"],
      briefMarkdown: "## Mic test in coffee shop",
      deliverables: [{ type: "SHORT", count: 1 }],
      requiredTags: { mentions: ["@krono"], hashtags: ["#ad"] },
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 3_000_000,
      cpcRate: 500,
      maxBonusPerCreator: 500_000,
      targetUrl: "https://krono.in/anc",
      liveDurationDays: 5,
      draftTurnaroundDays: 4,
      applicationDeadline: "2027-02-28T00:00:00.000Z",
      slots: 2,
      budgetTotal: 7_000_000
    });
    const openTechId = openTech.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${openTechId}/publish`).expect(200);

    // Creator authenticates and queries marketplace
    const creatorAgent = request.agent(app);
    const creatorReg = await creatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Aarchi Creator4",
      email: "aarchi4@creators.in",
      password: "Password@123",
      handle: "@aarchicreates4",
      primaryNiche: "Lifestyle"
    });
    const creatorObjId = new mongoose.Types.ObjectId(creatorReg.body.user._id as string);

    // Draft detail returns 404 in Marketplace
    expect((await creatorAgent.get(`/api/v1/marketplace/campaigns/${draftId}`)).status).toBe(404);

    // Open detail returns 200 with brandName, slotsLeft, and no conversionKey
    const detailRes = await creatorAgent.get(`/api/v1/marketplace/campaigns/${openCoffeeId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.campaign.brandName).toBe("Kopi Craft Co.");
    expect(detailRes.body.campaign.slotsLeft).toBe(4);
    expect(detailRes.body.campaign.conversionKey).toBeUndefined();

    // Filter by niche=Tech
    const techList = await creatorAgent.get("/api/v1/marketplace/campaigns?niche=Tech");
    expect(techList.status).toBe(200);
    expect(techList.body.items).toHaveLength(1);
    expect(techList.body.items[0].title).toBe("Studio ANC Headphones");

    // Filter by q=Kopi and compensationType=FIXED
    const qList = await creatorAgent.get(
      "/api/v1/marketplace/campaigns?q=Kopi&compensationType=FIXED"
    );
    expect(qList.status).toBe(200);
    expect(qList.body.items).toHaveLength(1);
    expect(qList.body.items[0].title).toBe("Monsoon Cold Brew Kit");

    // Seed collaboration, clicks (incl. bot & non-unique), and conversion for Step 4.4 Analytics verification
    const techCollab = await CollaborationModel.create({
      campaignId: new mongoose.Types.ObjectId(openTechId),
      creatorId: creatorObjId,
      orgId: new mongoose.Types.ObjectId(openTech.body.campaign.orgId as string),
      pitch: "Studio ANC audio test.",
      selectedPlatform: "YOUTUBE",
      contentFormat: "Review",
      proposedTurnaroundDays: 3,
      publishWindow: "Within 48h",
      complianceConfirmed: true,
      status: "LIVE_MONITORING",
      escrowLocked: 3_500_000,
      daysVerified: 2,
      contractedDays: 5,
      verifiedClicks: 2,
      conversions: 1
    });

    await ClickEventModel.insertMany([
      {
        collaborationId: techCollab._id,
        campaignId: techCollab.campaignId,
        slug: "anc-1",
        ts: new Date("2026-12-26T10:00:00.000Z"),
        visitorHash: "v1",
        isUnique: true,
        isBot: false
      },
      {
        collaborationId: techCollab._id,
        campaignId: techCollab.campaignId,
        slug: "anc-1",
        ts: new Date("2026-12-26T11:00:00.000Z"),
        visitorHash: "v1",
        isUnique: false,
        isBot: false
      },
      {
        collaborationId: techCollab._id,
        campaignId: techCollab.campaignId,
        slug: "anc-1",
        ts: new Date("2026-12-27T09:00:00.000Z"),
        visitorHash: "v2",
        isUnique: true,
        isBot: false
      },
      {
        collaborationId: techCollab._id,
        campaignId: techCollab.campaignId,
        slug: "anc-1",
        ts: new Date("2026-12-27T12:00:00.000Z"),
        visitorHash: "bot1",
        isUnique: true,
        isBot: true
      }
    ]);

    await ConversionEventModel.create({
      collaborationId: techCollab._id,
      orderId: "ORD-ANC-1",
      orderValue: 899_900
    });

    // Analytics & Timeseries endpoints
    const analyticsRes = await brandAgent.get(`/api/v1/campaigns/${openTechId}/analytics`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalVerifiedClicks).toBe(2);
    expect(analyticsRes.body.summary.totalBotClicks).toBe(1);
    expect(analyticsRes.body.summary.totalConversions).toBe(1);
    expect(analyticsRes.body.summary.totalRevenuePaise).toBe(899_900);
    expect(analyticsRes.body.creators).toHaveLength(1);
    // payout 3_000_000 + 2 * 500 = 3_001_000 over 2 clicks -> 1_500_500 CPC
    expect(analyticsRes.body.creators[0].committedPayoutPaise).toBe(3_001_000);
    expect(analyticsRes.body.creators[0].costPerClickPaise).toBe(1_500_500);

    const seriesRes = await brandAgent.get(
      `/api/v1/campaigns/${openTechId}/analytics/timeseries?interval=day`
    );
    expect(seriesRes.status).toBe(200);
    expect(seriesRes.body.series).toEqual([
      { date: "2026-12-26", totalClicks: 2, uniqueClicks: 1, botClicks: 0 },
      { date: "2026-12-27", totalClicks: 2, uniqueClicks: 1, botClicks: 1 }
    ]);

    // Creator blocked from Brand Analytics (403)
    expect((await creatorAgent.get(`/api/v1/campaigns/${openTechId}/analytics`)).status).toBe(403);
  });
});
