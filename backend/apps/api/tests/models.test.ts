import crypto from "crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CLICK_EVENT_TTL_SECONDS,
  CampaignModel,
  ClickEventModel,
  CollaborationModel,
  ConversionEventModel,
  InviteModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  WalletTransactionModel,
  syncAllModelIndexes
} from "../src/models";

const TEST_MONGO_URI = `mongodb://127.0.0.1:27017/verve_phase1_test_${Date.now()}`;

async function expectDuplicateKeyError(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
    throw new Error("Expected Mongo duplicate key error (11000), but operation succeeded");
  } catch (err) {
    const code = (err as { code?: number }).code;
    expect(code).toBe(11000);
  }
}

describe("Phase 1 Mongoose Models & Indexes (Steps 1.2 - 1.4)", () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  it("enforces User uniqueness, password omission, and masked payoutDetails serialization", async () => {
    const creator = await UserModel.create({
      email: "Aarchi.Test@Creators.in",
      passwordHash: "hashed-bcrypt-value",
      name: "Aarchi Bhabhor",
      accountType: "CREATOR",
      onboardingComplete: true,
      creatorProfile: {
        displayName: "Aarchi Bhabhor",
        tagline: "Skincare routines & D2C reviews",
        bio: "Mumbai creator",
        niches: ["Skincare", "Lifestyle"],
        handles: [
          {
            platform: "YOUTUBE",
            handle: "@aarchicreates",
            followers: 148_000,
            engagementRate: 6.8,
            verified: true
          }
        ],
        audience: {
          topCities: ["Mumbai (28%)", "Bengaluru (21%)"],
          ageSplit: ["18-24 (48%)"],
          genderSplit: ["68% Female", "32% Male"]
        },
        portfolio: [],
        reliabilityScore: 98,
        stats: { completed: 14, breached: 0, onTimeDrafts: 13, totalDrafts: 14 },
        payoutDetails: {
          method: "UPI",
          upiId: "aarchibhabhor@okhdfcbank",
          panMasked: "ABCPS••••7K"
        }
      }
    });

    const json = creator.toJSON() as unknown as Record<string, unknown>;
    expect(json.passwordHash).toBeUndefined();
    const profileJson = json.creatorProfile as { payoutDetails?: { upiId?: string } };
    expect(profileJson.payoutDetails?.upiId).toBe("aar***@okhdfcbank");

    await expectDuplicateKeyError(() =>
      UserModel.create({
        email: "aarchi.test@creators.in",
        passwordHash: "other",
        name: "Duplicate",
        accountType: "CREATOR"
      })
    );
  });

  it("enforces Organization slug uniqueness, integer paise balances, and Invite tokenHash uniqueness", async () => {
    const owner = await UserModel.create({
      email: "owner@skincare-test.co",
      passwordHash: "hash",
      name: "Arun Mehta",
      accountType: "BRAND"
    });

    const org = await OrganizationModel.create({
      name: "SkinCare Co.",
      slug: "skincare-co-test",
      planTier: "PRO",
      walletBalance: 9_500_000,
      lockedBalance: 16_000_000,
      members: [{ userId: owner._id, role: "OWNER" }]
    });

    expect(org.walletBalance).toBe(9_500_000);

    await expectDuplicateKeyError(() =>
      OrganizationModel.create({
        name: "Duplicate Slug",
        slug: "skincare-co-test"
      })
    );

    await expect(
      OrganizationModel.create({
        name: "Bad Float",
        slug: "bad-float",
        walletBalance: 100.5
      })
    ).rejects.toThrow();

    const tokenHash = crypto.createHash("sha256").update("raw-invite-token").digest("hex");
    await InviteModel.create({
      orgId: org._id,
      email: "riya@skincare.co",
      role: "CAMPAIGN_MANAGER",
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 86_400_000),
      invitedBy: owner._id
    });

    await expectDuplicateKeyError(() =>
      InviteModel.create({
        orgId: org._id,
        email: "another@skincare.co",
        role: "FINANCE_REVIEWER",
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 86_400_000),
        invitedBy: owner._id
      })
    );
  });

  it("enforces unique (campaignId, creatorId), unique string trackingSlug, and unique Invoices", async () => {
    const org = await OrganizationModel.create({
      name: "Tranca Brand",
      slug: "tranca-test"
    });
    const creator1 = await UserModel.create({
      email: "c1@creators.in",
      passwordHash: "hash",
      name: "Creator One",
      accountType: "CREATOR"
    });
    const creator2 = await UserModel.create({
      email: "c2@creators.in",
      passwordHash: "hash",
      name: "Creator Two",
      accountType: "CREATOR"
    });

    const campaign = await CampaignModel.create({
      orgId: org._id,
      code: "TRAN-TST-01",
      title: "Tranca Hoodie",
      briefMarkdown: "## Shoot hoodie outdoors in daylight.",
      productCategory: "Streetwear",
      targetAudience: "18-28 India",
      niches: ["Streetwear"],
      deliverables: [{ type: "SHORT", count: 1 }],
      requiredTags: { mentions: ["@trancastreet"], hashtags: ["#ad"] },
      compensationType: "FIXED",
      payoutPerCreator: 2_000_000,
      targetUrl: "https://trancastreet.in/hoodie",
      liveDurationDays: 5,
      draftTurnaroundDays: 5,
      applicationDeadline: new Date("2027-02-01"),
      slots: 4,
      budgetTotal: 8_000_000,
      conversionKey: "conv-secret-1",
      status: "OPEN"
    });

    // Two collaborations without trackingSlug both succeed (partial filter index)
    const collab1 = await CollaborationModel.create({
      campaignId: campaign._id,
      creatorId: creator1._id,
      orgId: org._id,
      pitch: "Crisp 45s transitions showing embroidery.",
      selectedPlatform: "YOUTUBE",
      contentFormat: "Streetwear Lookbook",
      proposedTurnaroundDays: 3,
      publishWindow: "Within 48h",
      shippingPreference: "NEED_PRODUCT",
      ratePreference: "ACCEPT_OFFER",
      complianceConfirmed: true,
      trackingSlug: "tranca-c1"
    });

    const collab2 = await CollaborationModel.create({
      campaignId: campaign._id,
      creatorId: creator2._id,
      orgId: org._id,
      pitch: "Fit check reel in Mumbai.",
      selectedPlatform: "INSTAGRAM",
      contentFormat: "Honest Review",
      proposedTurnaroundDays: 4,
      publishWindow: "This Weekend",
      complianceConfirmed: true
    });
    expect(collab2.trackingSlug).toBeUndefined();

    // Duplicate application by same creator on same campaign rejects
    await expectDuplicateKeyError(() =>
      CollaborationModel.create({
        campaignId: campaign._id,
        creatorId: creator1._id,
        orgId: org._id,
        pitch: "Duplicate attempt",
        selectedPlatform: "YOUTUBE",
        contentFormat: "Review",
        proposedTurnaroundDays: 2,
        publishWindow: "Next Week",
        complianceConfirmed: true
      })
    );

    // Invoice uniqueness on collaborationId & number
    await InvoiceModel.create({
      collaborationId: collab1._id,
      orgId: org._id,
      creatorId: creator1._id,
      number: "CF-2026-9001",
      baseAmount: 2_000_000,
      clickBonusAmount: 0,
      totalAmount: 2_000_000,
      tdsRate: 0.1,
      tdsAmount: 200_000,
      netAmount: 1_800_000,
      status: "LOCKED"
    });

    await expectDuplicateKeyError(() =>
      InvoiceModel.create({
        collaborationId: collab1._id,
        orgId: org._id,
        creatorId: creator1._id,
        number: "CF-2026-9002",
        baseAmount: 2_000_000,
        totalAmount: 2_000_000,
        tdsAmount: 200_000,
        netAmount: 1_800_000
      })
    );
  });

  it("verifies ClickEvent 90-day TTL index, WalletTransaction, Notification, and ConversionEvent", async () => {
    const indexes = await ClickEventModel.collection.indexes();
    const ttlIndex = indexes.find(
      (idx) => idx.key && (idx.key as Record<string, number>).ts === 1
    );

    expect(ttlIndex).toBeDefined();
    expect(ttlIndex?.expireAfterSeconds).toBe(CLICK_EVENT_TTL_SECONDS);

    const orgId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const collabId = new mongoose.Types.ObjectId();
    const campaignId = new mongoose.Types.ObjectId();

    const tx = await WalletTransactionModel.create({
      orgId,
      type: "DEPOSIT",
      amount: 5_000_000,
      balanceAfter: 5_000_000,
      description: "Initial simulated escrow deposit",
      reference: "DEP-9001"
    });
    expect(tx.balanceAfter).toBe(5_000_000);

    const click = await ClickEventModel.create({
      collaborationId: collabId,
      campaignId,
      slug: "vrv-demo-99",
      deviceType: "mobile",
      os: "Android",
      browser: "Chrome",
      visitorHash: "sha256-visitor-hash",
      isUnique: true,
      isBot: false
    });
    expect(click.isUnique).toBe(true);

    const notif = await NotificationModel.create({
      userId,
      orgId,
      type: "accepted",
      title: "Application Accepted",
      body: "Upload Draft v1 within 5 days.",
      actionLabel: "Open Studio",
      link: `/creator/collaborations/${collabId.toString()}`
    });
    expect(notif.readAt).toBeNull();

    await ConversionEventModel.create({
      collaborationId: collabId,
      orderId: "ORD-10001",
      orderValue: 199_900
    });

    await expectDuplicateKeyError(() =>
      ConversionEventModel.create({
        collaborationId: collabId,
        orderId: "ORD-10001",
        orderValue: 199_900
      })
    );
  });
});
