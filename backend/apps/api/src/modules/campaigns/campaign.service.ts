import crypto from "crypto";
import type { FilterQuery, Types } from "mongoose";
import type { CampaignStatus, OrgRole } from "@verve/shared";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  ClickEventModel,
  CollaborationModel,
  ConversionEventModel,
  OrganizationModel,
  type CampaignDocument
} from "../../models";
import { assertObjectId } from "../../utils/http";

function resolvePresetCoverImage(productCategory: string): string {
  const lower = productCategory.toLowerCase();
  if (
    lower.includes("coffee") ||
    lower.includes("lifestyle") ||
    lower.includes("beverage") ||
    lower.includes("food")
  ) {
    return "/images/campaigns/lifestyle-cover.jpg";
  }
  if (lower.includes("fit") || lower.includes("nutri") || lower.includes("protein")) {
    return "/images/campaigns/fitness-cover.jpg";
  }
  if (lower.includes("street") || lower.includes("apparel") || lower.includes("fashion")) {
    return "/images/campaigns/streetwear-cover.jpg";
  }
  if (lower.includes("tech") || lower.includes("audio") || lower.includes("gadget")) {
    return "/images/campaigns/tech-cover.jpg";
  }
  return "/images/campaigns/skincare-cover.jpg";
}

function generateCampaignCode(category: string): string {
  const cleanPrefix =
    category
      .replace(/[^a-zA-Z]/g, "")
      .slice(0, 4)
      .toUpperCase() || "VERV";
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${cleanPrefix}-${rand}`;
}

export async function assertCampaignOrgAccess(
  campaignIdRaw: string,
  auth: AuthenticatedContext,
  allowedRoles?: readonly OrgRole[]
): Promise<CampaignDocument> {
  if (auth.accountType !== "BRAND") {
    throw new AppError(403, "FORBIDDEN", "Brand organization access required");
  }

  const campaignId = assertObjectId(campaignIdRaw, "campaignId");
  const campaign = await CampaignModel.findById(campaignId);
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
  }

  const org = await OrganizationModel.findById(campaign.orgId);
  const member = org?.members.find((m) => m.userId.toString() === auth.userId);
  if (!member) {
    throw new AppError(403, "FORBIDDEN", "You do not belong to the campaign organization");
  }

  if (allowedRoles && !allowedRoles.includes(member.role)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      `Requires organization role: ${allowedRoles.join(" or ")}`
    );
  }

  return campaign;
}

export async function createBrandCampaign(
  orgId: Types.ObjectId,
  input: {
    title: string;
    productCategory: string;
    targetAudience: string;
    niches: string[];
    briefMarkdown: string;
    coverImage?: string;
    coverKey?: string;
    deliverables: Array<{ type: "REEL" | "SHORT" | "STORY" | "POST"; count: number; durationNote?: string }>;
    requiredTags: { mentions: string[]; hashtags: string[] };
    compensationType: "FIXED" | "AFFILIATE_CPC" | "BARTER_CASH";
    payoutPerCreator: number;
    cpcRate: number;
    maxBonusPerCreator: number;
    barterDescription?: string;
    targetUrl: string;
    liveDurationDays: number;
    draftTurnaroundDays: number;
    applicationDeadline: Date;
    slots: number;
    budgetTotal: number;
  }
): Promise<CampaignDocument> {
  const code = generateCampaignCode(input.productCategory);
  const conversionKey = crypto.randomBytes(24).toString("hex");
  const coverImage = input.coverImage || resolvePresetCoverImage(input.productCategory);

  return CampaignModel.create({
    orgId,
    code,
    title: input.title,
    productCategory: input.productCategory,
    targetAudience: input.targetAudience,
    niches: input.niches,
    briefMarkdown: input.briefMarkdown,
    coverImage,
    coverKey: input.coverKey,
    deliverables: input.deliverables,
    requiredTags: input.requiredTags,
    compensationType: input.compensationType,
    payoutPerCreator: input.payoutPerCreator,
    cpcRate: input.cpcRate,
    maxBonusPerCreator: input.maxBonusPerCreator,
    barterDescription: input.barterDescription,
    targetUrl: input.targetUrl,
    liveDurationDays: input.liveDurationDays,
    draftTurnaroundDays: input.draftTurnaroundDays,
    applicationDeadline: input.applicationDeadline,
    slots: input.slots,
    slotsFilled: 0,
    applicantCount: 0,
    budgetTotal: input.budgetTotal,
    budgetCommitted: 0,
    conversionKey,
    status: "DRAFT"
  });
}

export async function listBrandCampaigns(params: {
  orgId: Types.ObjectId;
  status?: CampaignStatus;
  q?: string;
  page: number;
  limit: number;
}) {
  const query: FilterQuery<CampaignDocument> = {
    orgId: params.orgId,
    ...(params.status ? { status: params.status } : {})
  };

  if (params.q && params.q.trim().length > 0) {
    const regex = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    query.$or = [
      { title: regex },
      { code: regex },
      { productCategory: regex },
      { niches: regex }
    ];
  }

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    CampaignModel.find(query)
      .select("-conversionKey")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(params.limit),
    CampaignModel.countDocuments(query)
  ]);

  return {
    items,
    page: params.page,
    limit: params.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.limit))
  };
}

const SAFE_OPEN_EDIT_FIELDS = new Set([
  "title",
  "targetAudience",
  "briefMarkdown",
  "coverImage",
  "coverKey",
  "applicationDeadline",
  "slots",
  "budgetTotal"
]);

export async function updateBrandCampaign(
  campaign: CampaignDocument,
  updates: Record<string, unknown>
): Promise<CampaignDocument> {
  if (campaign.status !== "DRAFT" && campaign.status !== "OPEN") {
    throw new AppError(
      409,
      "CAMPAIGN_NOT_EDITABLE",
      `Cannot edit campaign in status ${campaign.status}`
    );
  }

  if (campaign.status === "OPEN") {
    const disallowedKeys = Object.keys(updates).filter(
      (k) => updates[k] !== undefined && !SAFE_OPEN_EDIT_FIELDS.has(k)
    );
    if (disallowedKeys.length > 0) {
      throw new AppError(
        409,
        "IMMUTABLE_OPEN_CAMPAIGN_FIELD",
        `Fields [${disallowedKeys.join(", ")}] cannot be modified once campaign is OPEN`
      );
    }
  }

  const nextSlots =
    typeof updates.slots === "number" ? updates.slots : campaign.slots;
  if (nextSlots < campaign.slotsFilled) {
    throw new AppError(
      409,
      "SLOTS_BELOW_FILLED",
      `slots (${nextSlots}) cannot be reduced below slotsFilled (${campaign.slotsFilled})`
    );
  }

  const nextPayout =
    typeof updates.payoutPerCreator === "number"
      ? updates.payoutPerCreator
      : campaign.payoutPerCreator;
  const nextMaxBonus =
    typeof updates.maxBonusPerCreator === "number"
      ? updates.maxBonusPerCreator
      : campaign.maxBonusPerCreator;
  const nextCompType =
    typeof updates.compensationType === "string"
      ? updates.compensationType
      : campaign.compensationType;
  const nextBudget =
    typeof updates.budgetTotal === "number" ? updates.budgetTotal : campaign.budgetTotal;

  const lockPerCreator =
    nextCompType === "AFFILIATE_CPC" ? nextPayout + nextMaxBonus : nextPayout;
  const requiredMinBudget = lockPerCreator * nextSlots;
  if (nextBudget < requiredMinBudget || nextBudget < campaign.budgetCommitted) {
    throw new AppError(
      400,
      "INSUFFICIENT_CAMPAIGN_BUDGET",
      `budgetTotal must cover at least ${Math.max(requiredMinBudget, campaign.budgetCommitted)} paise`
    );
  }

  Object.assign(campaign, updates);
  await campaign.save();
  return campaign;
}

export async function publishBrandCampaign(campaign: CampaignDocument): Promise<CampaignDocument> {
  if (campaign.status !== "DRAFT") {
    throw new AppError(
      409,
      "INVALID_CAMPAIGN_STATUS",
      `Only DRAFT campaigns can be published (current: ${campaign.status})`
    );
  }
  const updated = await CampaignModel.findOneAndUpdate(
    { _id: campaign._id, status: "DRAFT" },
    { $set: { status: "OPEN" } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(409, "INVALID_CAMPAIGN_STATUS", "Campaign is no longer in DRAFT status");
  }
  return updated;
}

export async function closeBrandCampaign(campaign: CampaignDocument): Promise<CampaignDocument> {
  if (campaign.status !== "OPEN") {
    throw new AppError(
      409,
      "INVALID_CAMPAIGN_STATUS",
      `Only OPEN campaigns can close applications (current: ${campaign.status})`
    );
  }
  const updated = await CampaignModel.findOneAndUpdate(
    { _id: campaign._id, status: "OPEN" },
    { $set: { status: "ACTIVE" } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(409, "INVALID_CAMPAIGN_STATUS", "Campaign is no longer in OPEN status");
  }
  return updated;
}

export async function getCampaignAnalyticsSummary(campaign: CampaignDocument) {
  const collaborations = await CollaborationModel.find({
    campaignId: campaign._id,
    status: { $nin: ["APPLIED", "REJECTED"] }
  }).populate("creatorId", "name creatorProfile.displayName creatorProfile.handles");

  const clickAgg = await ClickEventModel.aggregate<{
    _id: { collabId: Types.ObjectId; isBot: boolean; isUnique: boolean };
    count: number;
  }>([
    { $match: { campaignId: campaign._id } },
    {
      $group: {
        _id: { collabId: "$collaborationId", isBot: "$isBot", isUnique: "$isUnique" },
        count: { $sum: 1 }
      }
    }
  ]);

  const conversionAgg = await ConversionEventModel.aggregate<{
    _id: Types.ObjectId;
    count: number;
    revenuePaise: number;
  }>([
    { $match: { collaborationId: { $in: collaborations.map((c) => c._id) } } },
    {
      $group: {
        _id: "$collaborationId",
        count: { $sum: 1 },
        revenuePaise: { $sum: "$orderValue" }
      }
    }
  ]);

  const clickMap = new Map<string, { total: number; unique: number; bot: number }>();
  for (const row of clickAgg) {
    const key = row._id.collabId.toString();
    const cur = clickMap.get(key) ?? { total: 0, unique: 0, bot: 0 };
    cur.total += row.count;
    if (row._id.isBot) cur.bot += row.count;
    if (!row._id.isBot && row._id.isUnique) cur.unique += row.count;
    clickMap.set(key, cur);
  }

  const convMap = new Map(conversionAgg.map((r) => [r._id.toString(), r]));

  let totalVerifiedClicks = 0;
  let totalBotClicks = 0;
  let totalConversions = 0;
  let totalRevenuePaise = 0;
  let totalCommittedPaise = 0;

  const creators = collaborations.map((col) => {
    const key = col._id.toString();
    const clickStats = clickMap.get(key);
    const verifiedClicks = Math.max(col.verifiedClicks, clickStats?.unique ?? 0);
    const botClicks = clickStats?.bot ?? 0;
    const convStats = convMap.get(key);
    const conversions = Math.max(col.conversions, convStats?.count ?? 0);
    const revenuePaise = convStats?.revenuePaise ?? 0;

    const bonusPaise =
      campaign.compensationType === "AFFILIATE_CPC"
        ? Math.min(verifiedClicks * campaign.cpcRate, campaign.maxBonusPerCreator)
        : 0;
    const committedPayoutPaise = campaign.payoutPerCreator + bonusPaise;
    const costPerClickPaise =
      verifiedClicks > 0 ? Math.round(committedPayoutPaise / verifiedClicks) : 0;

    totalVerifiedClicks += verifiedClicks;
    totalBotClicks += botClicks;
    totalConversions += conversions;
    totalRevenuePaise += revenuePaise;
    totalCommittedPaise += col.escrowLocked > 0 ? col.escrowLocked : committedPayoutPaise;

    const creatorObj = col.creatorId as unknown as {
      _id: Types.ObjectId;
      name?: string;
      creatorProfile?: { displayName?: string };
    };

    return {
      collaborationId: key,
      creatorId: creatorObj._id.toString(),
      creatorName: creatorObj.creatorProfile?.displayName ?? creatorObj.name ?? "Creator",
      platform: col.selectedPlatform,
      status: col.status,
      daysVerified: col.daysVerified,
      contractedDays: col.contractedDays,
      verifiedClicks,
      botClicks,
      conversions,
      revenuePaise,
      escrowLockedPaise: col.escrowLocked,
      committedPayoutPaise,
      costPerClickPaise
    };
  });

  const blendedCpcPaise =
    totalVerifiedClicks > 0 ? Math.round(totalCommittedPaise / totalVerifiedClicks) : 0;
  const budgetUtilizationPct =
    campaign.budgetTotal > 0
      ? Math.min(100, Math.round((campaign.budgetCommitted / campaign.budgetTotal) * 100))
      : 0;

  return {
    campaignId: campaign._id.toString(),
    code: campaign.code,
    title: campaign.title,
    summary: {
      totalVerifiedClicks,
      totalBotClicks,
      totalConversions,
      totalRevenuePaise,
      totalCommittedPaise,
      blendedCpcPaise,
      budgetTotalPaise: campaign.budgetTotal,
      budgetCommittedPaise: campaign.budgetCommitted,
      budgetUtilizationPct
    },
    creators
  };
}

export async function getCampaignClickTimeseries(
  campaign: CampaignDocument,
  interval: "day" = "day"
) {
  const rows = await ClickEventModel.aggregate<{
    _id: string;
    totalClicks: number;
    uniqueClicks: number;
    botClicks: number;
  }>([
    { $match: { campaignId: campaign._id } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$ts" } },
        totalClicks: { $sum: 1 },
        uniqueClicks: {
          $sum: {
            $cond: [{ $and: [{ $eq: ["$isBot", false] }, { $eq: ["$isUnique", true] }] }, 1, 0]
          }
        },
        botClicks: {
          $sum: { $cond: [{ $eq: ["$isBot", true] }, 1, 0] }
        }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return {
    campaignId: campaign._id.toString(),
    interval,
    series: rows.map((r) => ({
      date: r._id,
      totalClicks: r.totalClicks,
      uniqueClicks: r.uniqueClicks,
      botClicks: r.botClicks
    }))
  };
}
