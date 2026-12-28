import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSITIONS,
  ApplyCampaignSchema,
  COLLABORATION_STATUSES,
  CreateCampaignSchema,
  assertValidTransition,
  calculateSettlementMath,
  canTransition,
  classifyFollowerTier,
  inrToPaise
} from "../src";

describe("@verve/shared domain rules (Step 1.1)", () => {
  it("validates collaboration state machine transitions strictly", () => {
    expect(canTransition("APPLIED", "ACCEPTED")).toBe(true);
    expect(canTransition("APPLIED", "REJECTED")).toBe(true);
    expect(canTransition("ACCEPTED", "DRAFT_SUBMITTED")).toBe(true);
    expect(canTransition("ACCEPTED", "RELEASED")).toBe(true);
    expect(canTransition("DRAFT_SUBMITTED", "CHANGES_REQUESTED")).toBe(true);
    expect(canTransition("DRAFT_SUBMITTED", "APPROVED_TO_POST")).toBe(true);
    expect(canTransition("CHANGES_REQUESTED", "DRAFT_SUBMITTED")).toBe(true);
    expect(canTransition("APPROVED_TO_POST", "LIVE_MONITORING")).toBe(true);
    expect(canTransition("LIVE_MONITORING", "COMPLETED")).toBe(true);
    expect(canTransition("LIVE_MONITORING", "BREACHED")).toBe(true);

    // Invalid skips and terminal immutability
    expect(canTransition("APPLIED", "LIVE_MONITORING")).toBe(false);
    expect(canTransition("COMPLETED", "BREACHED")).toBe(false);
    expect(canTransition("REJECTED", "ACCEPTED")).toBe(false);
    expect(() => assertValidTransition("BREACHED", "COMPLETED")).toThrowError(
      /Invalid collaboration status transition/
    );

    // Every CollaborationStatus key is defined in ALLOWED_TRANSITIONS
    for (const status of COLLABORATION_STATUSES) {
      expect(ALLOWED_TRANSITIONS[status]).toBeDefined();
    }
  });

  it("computes integer paise math, capped CPC bonus, and 10% TDS accurately", () => {
    expect(inrToPaise(15_000)).toBe(1_500_000);
    const settlement = calculateSettlementMath({
      baseAmountPaise: 1_500_000,
      verifiedClicks: 2500,
      cpcRatePaise: 300, // uncapped = 750_000, cap = 600_000
      maxBonusPaise: 600_000,
      escrowLockedPaise: 2_100_000,
      tdsRate: 0.1
    });

    expect(settlement.clickBonusPaise).toBe(600_000);
    expect(settlement.grossTotalPaise).toBe(2_100_000);
    expect(settlement.tdsAmountPaise).toBe(210_000);
    expect(settlement.netPayablePaise).toBe(1_890_000);
    expect(settlement.excessRefundPaise).toBe(0);
  });

  it("enforces full 10-field creator pitch validation rules", () => {
    const valid = ApplyCampaignSchema.safeParse({
      pitch: "Daylight morning hydration test with close-up dropper finish.",
      selectedPlatform: "YOUTUBE (@aarchicreates · 148K Shorts Subs)",
      contentFormat: "Daylight Routine & Hook",
      proposedTurnaroundDays: 3,
      publishWindow: "Within 48h of Draft Approval",
      featuredClipId: "pf-1",
      shippingPreference: "NEED_PRODUCT",
      ratePreference: "COUNTER_QUOTE",
      counterQuotePaise: 1_800_000,
      usageRightsAccepted: true,
      complianceConfirmed: true
    });
    expect(valid.success).toBe(true);

    const missingCounter = ApplyCampaignSchema.safeParse({
      pitch: "Valid pitch longer than ten chars",
      selectedPlatform: "YOUTUBE",
      contentFormat: "Review",
      proposedTurnaroundDays: 2,
      publishWindow: "Next Week",
      ratePreference: "COUNTER_QUOTE",
      complianceConfirmed: true
    });
    expect(missingCounter.success).toBe(false);
  });

  it("rejects campaigns whose total budget cannot cover slots × creator lock", () => {
    const badBudget = CreateCampaignSchema.safeParse({
      title: "Test Campaign",
      productCategory: "Skincare",
      targetAudience: "18-30 Urban",
      niches: ["Skincare"],
      briefMarkdown: "## Campaign brief content longer than ten chars",
      deliverables: [{ type: "SHORT", count: 1 }],
      requiredTags: { mentions: ["@brand"], hashtags: ["#ad"] },
      compensationType: "AFFILIATE_CPC",
      payoutPerCreator: 1_500_000,
      cpcRate: 300,
      maxBonusPerCreator: 500_000,
      targetUrl: "https://example.com/product",
      liveDurationDays: 3,
      draftTurnaroundDays: 5,
      applicationDeadline: "2027-01-30",
      slots: 5,
      budgetTotal: 5_000_000 // needs 5 * 2_000_000 = 10_000_000
    });

    expect(badBudget.success).toBe(false);
    expect(classifyFollowerTier(8000)).toBe("NANO");
    expect(classifyFollowerTier(35000)).toBe("MICRO");
    expect(classifyFollowerTier(85000)).toBe("MID");
  });
});
