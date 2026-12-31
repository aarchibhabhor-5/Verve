import { Types } from "mongoose";
import {
  CREATOR_MILESTONE_LABELS,
  calculateSettlementMath
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  CollaborationModel,
  InvoiceModel,
  OrganizationModel,
  UserModel,
  type CampaignDocument,
  type CollaborationDocument,
  type InvoiceDocument,
  type OrganizationDocument,
  type UserDocument
} from "../../models";
import { assertObjectId } from "../../utils/http";
import { listUserNotifications } from "../notifications/notification.service";

function buildUtmShortUrl(baseUrl: string, slug?: string): string | null {
  if (!slug) return null;
  return `${baseUrl.replace(/\/+$/, "")}/c/${slug}`;
}

export async function getBrandDashboardData(
  org: OrganizationDocument,
  auth: AuthenticatedContext
) {
  const [campaigns, collaborations, notificationFeed, invoices] = await Promise.all([
    CampaignModel.find({ orgId: org._id }).select("-conversionKey").sort({ createdAt: -1 }),
    CollaborationModel.find({ orgId: org._id }).sort({ updatedAt: -1 }),
    listUserNotifications(auth.userId, 20),
    InvoiceModel.find({ orgId: org._id }).sort({ createdAt: -1 }).limit(20)
  ]);

  const activeCampaigns = campaigns.filter(
    (c) => c.status === "OPEN" || c.status === "ACTIVE"
  ).length;
  const openCampaigns = campaigns.filter((c) => c.status === "OPEN").length;
  const pendingDraftReviews = collaborations.filter(
    (c) => c.status === "DRAFT_SUBMITTED"
  ).length;
  const liveMonitoringDeals = collaborations.filter(
    (c) => c.status === "LIVE_MONITORING"
  ).length;
  const breachedDeals = collaborations.filter(
    (c) => c.status === "BREACHED"
  ).length;
  const verifiedClicks = collaborations.reduce(
    (sum, c) => sum + (c.verifiedClicks ?? 0),
    0
  );

  const creatorIds = Array.from(
    new Set(collaborations.map((c) => c.creatorId.toString()))
  ).map((id) => new Types.ObjectId(id));
  const creators =
    creatorIds.length > 0
      ? await UserModel.find({ _id: { $in: creatorIds } }).select(
          "name creatorProfile.displayName creatorProfile.handles creatorProfile.reliabilityScore"
        )
      : [];
  const creatorMap = new Map(creators.map((u) => [u._id.toString(), u]));
  const campaignMap = new Map(campaigns.map((c) => [c._id.toString(), c]));

  const pendingReviewsList = collaborations
    .filter((c) => c.status === "DRAFT_SUBMITTED")
    .slice(0, 10)
    .map((c) => {
      const cmp = campaignMap.get(c.campaignId.toString());
      const cr = creatorMap.get(c.creatorId.toString());
      const latestDraft = c.drafts[c.drafts.length - 1];
      return {
        collaborationId: c._id.toString(),
        campaignId: c.campaignId.toString(),
        campaignTitle: cmp?.title ?? "Campaign",
        creatorName: cr?.creatorProfile?.displayName ?? cr?.name ?? "Creator",
        latestVersion: latestDraft?.version ?? 1,
        uploadedAt: latestDraft?.uploadedAt ?? c.updatedAt
      };
    });

  const liveDealsList = collaborations
    .filter((c) => c.status === "LIVE_MONITORING" || c.status === "BREACHED")
    .slice(0, 10)
    .map((c) => {
      const cmp = campaignMap.get(c.campaignId.toString());
      const cr = creatorMap.get(c.creatorId.toString());
      return {
        collaborationId: c._id.toString(),
        campaignTitle: cmp?.title ?? "Campaign",
        creatorName: cr?.creatorProfile?.displayName ?? cr?.name ?? "Creator",
        status: c.status,
        daysVerified: c.daysVerified,
        contractedDays: c.contractedDays,
        verifiedClicks: c.verifiedClicks,
        breach: c.breach
      };
    });

  return {
    organization: {
      id: org._id.toString(),
      name: org.name,
      slug: org.slug,
      productCategory: org.productCategory,
      verified: org.verified,
      planTier: org.planTier,
      orgRole: auth.orgRole
    },
    kpis: {
      activeCampaigns,
      openCampaigns,
      lockedEscrowPaise: org.lockedBalance,
      availableWalletPaise: org.walletBalance,
      totalReservePaise: org.walletBalance + org.lockedBalance,
      pendingDraftReviews,
      verifiedClicks,
      liveMonitoringDeals,
      breachedDeals
    },
    campaigns: campaigns.map((c) => ({
      id: c._id.toString(),
      code: c.code,
      title: c.title,
      coverImage: c.coverImage,
      productCategory: c.productCategory,
      compensationType: c.compensationType,
      payoutPerCreator: c.payoutPerCreator,
      slots: c.slots,
      slotsFilled: c.slotsFilled,
      applicantCount: c.applicantCount,
      budgetTotal: c.budgetTotal,
      budgetCommitted: c.budgetCommitted,
      applicationDeadline: c.applicationDeadline,
      status: c.status
    })),
    pendingReviews: pendingReviewsList,
    monitoringDeals: liveDealsList,
    recentInvoicesCount: invoices.length,
    notifications: notificationFeed
  };
}

interface CreatorHydratedBundle {
  creator: UserDocument;
  collaborations: CollaborationDocument[];
  invoices: InvoiceDocument[];
  campaignMap: Map<string, CampaignDocument>;
  orgMap: Map<string, OrganizationDocument>;
  invoiceByCollab: Map<string, InvoiceDocument>;
  totals: {
    escrowLockedNetPaise: number;
    unlockedReadyNetPaise: number;
    paidNetPaise: number;
    totalTdsDeductedPaise: number;
  };
  dealsWithMath: Array<{
    collaborationId: string;
    campaignId: string;
    campaignTitle: string;
    campaignCode: string;
    brandName: string;
    coverImage?: string;
    compensationType: string;
    selectedPlatform: string;
    status: CollaborationDocument["status"];
    milestoneLabel: string;
    daysVerified: number;
    contractedDays: number;
    verifiedClicks: number;
    cpcRatePaise: number;
    maxBonusPerCreatorPaise: number;
    projectedBonusPaise: number;
    baseAmountPaise: number;
    grossTotalPaise: number;
    tdsRate: number;
    tdsAmountPaise: number;
    netAmountPaise: number;
    trackingSlug: string | null;
    shortUrl: string | null;
    livePostUrl: string | null;
    draftDueAt: Date | null;
    breach: CollaborationDocument["breach"];
    invoiceId: string | null;
    invoiceNumber: string | null;
    invoiceStatus: InvoiceDocument["status"] | null;
  }>;
  invoiceRows: Array<{
    id: string;
    number: string;
    collaborationId: string;
    campaignTitle: string;
    campaignCode: string;
    brandName: string;
    baseAmount: number;
    clickBonusAmount: number;
    totalAmount: number;
    tdsRate: number;
    tdsAmount: number;
    netAmount: number;
    status: InvoiceDocument["status"];
    paidAt: Date | null;
    hasPdf: boolean;
    createdAt: Date;
  }>;
}

async function loadCreatorHydratedBundle(
  auth: AuthenticatedContext,
  env: AppEnv
): Promise<CreatorHydratedBundle> {
  const creatorId = assertObjectId(auth.userId, "creatorId");
  const [creator, collaborations, invoices] = await Promise.all([
    UserModel.findById(creatorId),
    CollaborationModel.find({ creatorId }).sort({ updatedAt: -1, _id: -1 }),
    InvoiceModel.find({ creatorId }).sort({ createdAt: -1, _id: -1 })
  ]);

  if (!creator) {
    throw new AppError(404, "USER_NOT_FOUND", "Creator account not found");
  }

  const campaignIds = Array.from(
    new Set(collaborations.map((c) => c.campaignId.toString()))
  ).map((id) => new Types.ObjectId(id));
  const orgIds = Array.from(
    new Set(collaborations.map((c) => c.orgId.toString()))
  ).map((id) => new Types.ObjectId(id));

  const [campaigns, orgs] = await Promise.all([
    campaignIds.length > 0
      ? CampaignModel.find({ _id: { $in: campaignIds } }).select("-conversionKey")
      : Promise.resolve([]),
    orgIds.length > 0
      ? OrganizationModel.find({ _id: { $in: orgIds } }).select("name productCategory verified")
      : Promise.resolve([])
  ]);

  const campaignMap = new Map(campaigns.map((c) => [c._id.toString(), c]));
  const orgMap = new Map(orgs.map((o) => [o._id.toString(), o]));
  const invoiceByCollab = new Map(invoices.map((i) => [i.collaborationId.toString(), i]));

  let escrowLockedNetPaise = 0;
  let unlockedReadyNetPaise = 0;
  let paidNetPaise = 0;
  let totalTdsDeductedPaise = 0;

  for (const inv of invoices) {
    if (inv.status === "LOCKED") {
      escrowLockedNetPaise += inv.netAmount;
    } else if (inv.status === "UNLOCKED") {
      unlockedReadyNetPaise += inv.netAmount;
      totalTdsDeductedPaise += inv.tdsAmount;
    } else if (inv.status === "PAID") {
      paidNetPaise += inv.netAmount;
      totalTdsDeductedPaise += inv.tdsAmount;
    }
  }

  const dealsWithMath = collaborations.map((collab) => {
    const cmp = campaignMap.get(collab.campaignId.toString());
    const org = orgMap.get(collab.orgId.toString());
    const inv = invoiceByCollab.get(collab._id.toString());

    const isCpc = cmp?.compensationType === "AFFILIATE_CPC";
    const basePaise = inv?.baseAmount ?? cmp?.payoutPerCreator ?? 0;
    const cpcRatePaise = isCpc ? cmp?.cpcRate ?? 0 : 0;
    const maxBonusPaise = isCpc ? cmp?.maxBonusPerCreator ?? 0 : 0;

    const math = calculateSettlementMath({
      baseAmountPaise: basePaise,
      verifiedClicks: collab.verifiedClicks,
      cpcRatePaise,
      maxBonusPaise,
      escrowLockedPaise: collab.escrowLocked,
      tdsRate: inv?.tdsRate ?? env.TDS_RATE
    });

    return {
      collaborationId: collab._id.toString(),
      campaignId: collab.campaignId.toString(),
      campaignTitle: cmp?.title ?? "Campaign",
      campaignCode: cmp?.code ?? "CAMPAIGN",
      brandName: org?.name ?? "Verified Brand",
      coverImage: cmp?.coverImage,
      compensationType: cmp?.compensationType ?? "FIXED",
      selectedPlatform: collab.selectedPlatform,
      status: collab.status,
      milestoneLabel: CREATOR_MILESTONE_LABELS[collab.status],
      daysVerified: collab.daysVerified,
      contractedDays: collab.contractedDays,
      verifiedClicks: collab.verifiedClicks,
      cpcRatePaise,
      maxBonusPerCreatorPaise: maxBonusPaise,
      projectedBonusPaise: inv && (inv.status === "UNLOCKED" || inv.status === "PAID")
        ? inv.clickBonusAmount
        : math.clickBonusPaise,
      baseAmountPaise: math.baseAmountPaise,
      grossTotalPaise: inv ? inv.totalAmount : math.grossTotalPaise,
      tdsRate: inv ? inv.tdsRate : math.tdsRate,
      tdsAmountPaise: inv ? inv.tdsAmount : math.tdsAmountPaise,
      netAmountPaise: inv ? inv.netAmount : math.netPayablePaise,
      trackingSlug: collab.trackingSlug ?? null,
      shortUrl: buildUtmShortUrl(env.SHORT_LINK_BASE_URL, collab.trackingSlug),
      livePostUrl: collab.livePostUrl ?? null,
      draftDueAt: collab.draftDueAt,
      breach: collab.breach,
      invoiceId: inv ? inv._id.toString() : null,
      invoiceNumber: inv ? inv.number : null,
      invoiceStatus: inv ? inv.status : null
    };
  });

  const invoiceRows = invoices.map((inv) => {
    const deal = collaborations.find(
      (c) => c._id.toString() === inv.collaborationId.toString()
    );
    const cmp = deal ? campaignMap.get(deal.campaignId.toString()) : undefined;
    const org = deal ? orgMap.get(deal.orgId.toString()) : undefined;
    return {
      id: inv._id.toString(),
      number: inv.number,
      collaborationId: inv.collaborationId.toString(),
      campaignTitle: cmp?.title ?? "Campaign",
      campaignCode: cmp?.code ?? "CAMPAIGN",
      brandName: org?.name ?? "Verified Brand",
      baseAmount: inv.baseAmount,
      clickBonusAmount: inv.clickBonusAmount,
      totalAmount: inv.totalAmount,
      tdsRate: inv.tdsRate,
      tdsAmount: inv.tdsAmount,
      netAmount: inv.netAmount,
      status: inv.status,
      paidAt: inv.paidAt,
      hasPdf: Boolean(inv.pdfKey),
      createdAt: inv.createdAt
    };
  });

  return {
    creator,
    collaborations,
    invoices,
    campaignMap,
    orgMap,
    invoiceByCollab,
    totals: {
      escrowLockedNetPaise,
      unlockedReadyNetPaise,
      paidNetPaise,
      totalTdsDeductedPaise
    },
    dealsWithMath,
    invoiceRows
  };
}

export async function getCreatorDashboardData(
  auth: AuthenticatedContext,
  env: AppEnv
) {
  const [bundle, notificationFeed] = await Promise.all([
    loadCreatorHydratedBundle(auth, env),
    listUserNotifications(auth.userId, 20)
  ]);

  const revisionQueueCount = bundle.collaborations.filter(
    (c) => c.status === "CHANGES_REQUESTED"
  ).length;
  const liveAuditsCount = bundle.collaborations.filter(
    (c) => c.status === "LIVE_MONITORING"
  ).length;

  const urgentRevisions = bundle.collaborations
    .filter((c) => c.status === "CHANGES_REQUESTED")
    .map((c) => {
      const cmp = bundle.campaignMap.get(c.campaignId.toString());
      const org = bundle.orgMap.get(c.orgId.toString());
      const latestDraft = c.drafts[c.drafts.length - 1];
      const comments = [...(latestDraft?.comments ?? [])]
        .sort((a, b) => a.timestampSec - b.timestampSec)
        .map((cm) => ({
          id: cm._id.toString(),
          timestampSec: cm.timestampSec,
          text: cm.text,
          resolved: cm.resolved
        }));
      return {
        collaborationId: c._id.toString(),
        campaignTitle: cmp?.title ?? "Campaign",
        brandName: org?.name ?? "Verified Brand",
        latestVersion: latestDraft?.version ?? 1,
        draftDueAt: c.draftDueAt,
        comments
      };
    });

  return {
    creator: {
      id: bundle.creator._id.toString(),
      name: bundle.creator.name,
      displayName: bundle.creator.creatorProfile?.displayName ?? bundle.creator.name,
      handle: bundle.creator.creatorProfile?.handles?.[0]?.handle ?? "@creator"
    },
    kpis: {
      upcomingEscrowPaise: bundle.totals.escrowLockedNetPaise,
      unlockedNetPaise: bundle.totals.unlockedReadyNetPaise,
      paidNetPaise: bundle.totals.paidNetPaise,
      revisionQueueCount,
      liveAuditsCount
    },
    urgentRevisions,
    activeDeals: bundle.dealsWithMath,
    payouts: bundle.invoiceRows,
    reliability: {
      reliabilityScore: bundle.creator.creatorProfile?.reliabilityScore ?? 95,
      stats: bundle.creator.creatorProfile?.stats ?? {
        completed: 0,
        breached: 0,
        onTimeDrafts: 0,
        totalDrafts: 0
      }
    },
    notifications: notificationFeed
  };
}

export async function getCreatorEarningsData(
  auth: AuthenticatedContext,
  env: AppEnv
) {
  const bundle = await loadCreatorHydratedBundle(auth, env);
  return {
    totals: bundle.totals,
    deals: bundle.dealsWithMath,
    invoices: bundle.invoiceRows
  };
}
