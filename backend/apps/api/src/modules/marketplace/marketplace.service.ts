import type { FilterQuery, Types } from "mongoose";
import type { CompensationType } from "@verve/shared";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  CollaborationModel,
  OrganizationModel,
  type CampaignDocument
} from "../../models";
import { assertObjectId } from "../../utils/http";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeMarketplaceCampaign(
  campaign: CampaignDocument,
  brandName: string,
  appliedByMe: boolean
) {
  return {
    id: campaign._id.toString(),
    code: campaign.code,
    brandName,
    title: campaign.title,
    productCategory: campaign.productCategory,
    targetAudience: campaign.targetAudience,
    niches: campaign.niches,
    coverImage: campaign.coverImage,
    briefMarkdown: campaign.briefMarkdown,
    deliverables: campaign.deliverables,
    requiredTags: campaign.requiredTags,
    compensationType: campaign.compensationType,
    payoutPerCreatorPaise: campaign.payoutPerCreator,
    cpcRatePaise: campaign.cpcRate,
    maxBonusPerCreatorPaise: campaign.maxBonusPerCreator,
    barterDescription: campaign.barterDescription,
    targetUrl: campaign.targetUrl,
    liveDurationDays: campaign.liveDurationDays,
    draftTurnaroundDays: campaign.draftTurnaroundDays,
    applicationDeadline: campaign.applicationDeadline.toISOString(),
    slotsTotal: campaign.slots,
    slotsFilled: campaign.slotsFilled,
    slotsLeft: Math.max(0, campaign.slots - campaign.slotsFilled),
    status: campaign.status,
    appliedByMe
  };
}

export async function listMarketplaceCampaigns(
  params: {
    q?: string;
    niche?: string;
    compensationType?: CompensationType;
    deadlineBefore?: Date;
    page: number;
    limit: number;
  },
  auth: AuthenticatedContext
) {
  const query: FilterQuery<CampaignDocument> = {
    status: "OPEN"
  };

  if (params.niche && params.niche.trim().toUpperCase() !== "ALL") {
    const nicheRegex = new RegExp(`^${escapeRegex(params.niche.trim())}$`, "i");
    query.$and = [{ $or: [{ niches: nicheRegex }, { productCategory: new RegExp(escapeRegex(params.niche.trim()), "i") }] }];
  }

  if (params.compensationType) {
    query.compensationType = params.compensationType;
  }

  if (params.deadlineBefore) {
    query.applicationDeadline = { $lte: params.deadlineBefore };
  }

  if (params.q && params.q.trim().length > 0) {
    const qRegex = new RegExp(escapeRegex(params.q.trim()), "i");
    const matchingOrgs = await OrganizationModel.find({ name: qRegex }).select("_id");
    const orgIds = matchingOrgs.map((o) => o._id);

    const searchClause: FilterQuery<CampaignDocument> = {
      $or: [
        { title: qRegex },
        { code: qRegex },
        { productCategory: qRegex },
        { niches: qRegex },
        ...(orgIds.length > 0 ? [{ orgId: { $in: orgIds } }] : [])
      ]
    };

    if (query.$and) {
      query.$and.push(searchClause);
    } else {
      query.$and = [searchClause];
    }
  }

  const skip = (params.page - 1) * params.limit;
  const [campaigns, total] = await Promise.all([
    CampaignModel.find(query)
      .select("-conversionKey")
      .sort({ applicationDeadline: 1, createdAt: -1 })
      .skip(skip)
      .limit(params.limit),
    CampaignModel.countDocuments(query)
  ]);

  const orgIds = Array.from(new Set(campaigns.map((c) => c.orgId.toString()))).map(
    (id) => id
  );
  const orgs = await OrganizationModel.find({ _id: { $in: orgIds } }).select("name");
  const orgNameMap = new Map(orgs.map((o) => [o._id.toString(), o.name]));

  const appliedSet = new Set<string>();
  if (auth.accountType === "CREATOR" && campaigns.length > 0) {
    const creatorObjectId = assertObjectId(auth.userId, "creatorId");
    const existingCollabs = await CollaborationModel.find({
      creatorId: creatorObjectId,
      campaignId: { $in: campaigns.map((c) => c._id as Types.ObjectId) }
    }).select("campaignId");
    for (const c of existingCollabs) {
      appliedSet.add(c.campaignId.toString());
    }
  }

  return {
    items: campaigns.map((cmp) =>
      serializeMarketplaceCampaign(
        cmp,
        orgNameMap.get(cmp.orgId.toString()) ?? "Verified Brand",
        appliedSet.has(cmp._id.toString())
      )
    ),
    page: params.page,
    limit: params.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.limit))
  };
}

export async function getMarketplaceCampaignDetail(
  campaignIdRaw: string,
  auth: AuthenticatedContext
) {
  const campaignId = assertObjectId(campaignIdRaw, "campaignId");
  const campaign = await CampaignModel.findById(campaignId).select("-conversionKey");

  // Draft and cancelled campaigns must stay hidden from Creator Marketplace
  if (!campaign || campaign.status === "DRAFT" || campaign.status === "CANCELLED") {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign brief not found");
  }

  let appliedByMe = false;
  if (auth.accountType === "CREATOR") {
    const creatorObjId = assertObjectId(auth.userId, "creatorId");
    const existing = await CollaborationModel.exists({
      campaignId: campaign._id,
      creatorId: creatorObjId
    });
    appliedByMe = Boolean(existing);
  }

  if (campaign.status !== "OPEN" && !appliedByMe && auth.accountType === "CREATOR") {
    // Non-applied closed/completed briefs are not open for new applications
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign brief not found");
  }

  const org = await OrganizationModel.findById(campaign.orgId).select("name");
  return serializeMarketplaceCampaign(
    campaign,
    org?.name ?? "Verified Brand",
    appliedByMe
  );
}
