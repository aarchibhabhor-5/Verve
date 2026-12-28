import crypto from "crypto";
import { Types, type ClientSession, type FilterQuery } from "mongoose";
import {
  CREATOR_MILESTONE_LABELS,
  calculateSettlementMath,
  canTransition,
  classifyFollowerTier,
  formatINR,
  type CollaborationStatus,
  type FollowerTier,
  type NotificationType,
  type OrgRole,
  type ProductShippingPreference,
  type RatePreference
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { runWithOptionalTransaction } from "../../db/transactions";
import { publishRealtimeEvent } from "../../integrations/realtime";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  CollaborationModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  type CampaignDocument,
  type CollaborationDocument,
  type CreatorProfileSubdoc,
  type InvoiceDocument,
  type OrganizationDocument,
  type UserDocument
} from "../../models";
import { assertObjectId } from "../../utils/http";
import { assertCampaignOrgAccess } from "../campaigns/campaign.service";
import { lockEscrow, refundEscrow } from "../wallet/wallet.service";

/** Thrown by `transitionCollaboration` on disallowed `Collaboration.status` transitions (HTTP 409). */
export class InvalidTransitionError extends AppError {
  public readonly fromStatus: CollaborationStatus;
  public readonly toStatus: CollaborationStatus;

  constructor(fromStatus: CollaborationStatus, toStatus: CollaborationStatus) {
    super(
      409,
      "INVALID_TRANSITION",
      `Invalid collaboration status transition: ${fromStatus} -> ${toStatus}`,
      { fromStatus, toStatus }
    );
    this.name = "InvalidTransitionError";
    this.fromStatus = fromStatus;
    this.toStatus = toStatus;
  }
}

export interface TransitionNotificationInput {
  userId: Types.ObjectId;
  orgId?: Types.ObjectId | null;
  type: NotificationType;
  title: string;
  body: string;
  actionLabel?: string;
  link: string;
}

export interface TransitionCollaborationParams {
  collaborationId: Types.ObjectId | string;
  toStatus: CollaborationStatus;
  actorId?: Types.ObjectId | string | null;
  detail: string;
  expectedFromStatus?: CollaborationStatus;
  filter?: FilterQuery<CollaborationDocument>;
  set?: Record<string, unknown>;
  push?: Record<string, unknown>;
  inc?: Record<string, number>;
  session?: ClientSession | null;
  notifications?: TransitionNotificationInput[];
  emitRealtime?: boolean;
}

function generateInvoiceNumber(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `CF-${year}-${suffix}`;
}

export function computeCreatorMetrics(profile?: CreatorProfileSubdoc): {
  totalFollowers: number;
  followerTier: FollowerTier;
  maxEngagementRate: number;
} {
  const handles = profile?.handles ?? [];
  const totalFollowers = handles.reduce((sum, h) => sum + (h.followers ?? 0), 0);
  const maxEngagementRate = handles.reduce(
    (max, h) => Math.max(max, h.engagementRate ?? 0),
    0
  );
  return {
    totalFollowers,
    followerTier: classifyFollowerTier(totalFollowers),
    maxEngagementRate
  };
}

function buildPublicCreatorSummary(user: UserDocument) {
  const metrics = computeCreatorMetrics(user.creatorProfile);
  return {
    id: user._id.toString(),
    name: user.name,
    displayName: user.creatorProfile?.displayName ?? user.name,
    tagline: user.creatorProfile?.tagline ?? "",
    bio: user.creatorProfile?.bio ?? "",
    niches: user.creatorProfile?.niches ?? [],
    handles: user.creatorProfile?.handles ?? [],
    audience: user.creatorProfile?.audience ?? {
      topCities: [],
      ageSplit: [],
      genderSplit: []
    },
    portfolio: user.creatorProfile?.portfolio ?? [],
    reliabilityScore: user.creatorProfile?.reliabilityScore ?? 95,
    stats: user.creatorProfile?.stats ?? {
      completed: 0,
      breached: 0,
      onTimeDrafts: 0,
      totalDrafts: 0
    },
    ...metrics
  };
}

function sanitizeCampaignSummary(campaign: CampaignDocument, orgName?: string) {
  return {
    id: campaign._id.toString(),
    code: campaign.code,
    brandName: orgName,
    title: campaign.title,
    productCategory: campaign.productCategory,
    coverImage: campaign.coverImage,
    compensationType: campaign.compensationType,
    payoutPerCreator: campaign.payoutPerCreator,
    cpcRate: campaign.cpcRate,
    maxBonusPerCreator: campaign.maxBonusPerCreator,
    barterDescription: campaign.barterDescription,
    deliverables: campaign.deliverables,
    requiredTags: campaign.requiredTags,
    targetUrl: campaign.targetUrl,
    liveDurationDays: campaign.liveDurationDays,
    draftTurnaroundDays: campaign.draftTurnaroundDays,
    applicationDeadline: campaign.applicationDeadline,
    status: campaign.status
  };
}

function serializeInvoiceSummary(invoice: InvoiceDocument | null | undefined) {
  if (!invoice) return null;
  return {
    id: invoice._id.toString(),
    number: invoice.number,
    status: invoice.status,
    baseAmount: invoice.baseAmount,
    clickBonusAmount: invoice.clickBonusAmount,
    totalAmount: invoice.totalAmount,
    tdsRate: invoice.tdsRate,
    tdsAmount: invoice.tdsAmount,
    netAmount: invoice.netAmount,
    paidAt: invoice.paidAt
  };
}

export function serializeCollaborationBase(doc: CollaborationDocument) {
  const json = doc.toJSON() as Record<string, unknown>;
  delete json.__v;
  return {
    ...json,
    id: doc._id.toString(),
    milestoneLabel: CREATOR_MILESTONE_LABELS[doc.status]
  };
}

export async function assertBrandCollaborationAccess(
  collabIdRaw: string,
  auth: AuthenticatedContext,
  allowedRoles?: readonly OrgRole[]
): Promise<{ collaboration: CollaborationDocument; org: OrganizationDocument; orgRole: OrgRole }> {
  if (auth.accountType !== "BRAND") {
    throw new AppError(403, "FORBIDDEN", "Brand organization access required");
  }

  const collabId = assertObjectId(collabIdRaw, "collaborationId");
  const collaboration = await CollaborationModel.findById(collabId);
  if (!collaboration) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }

  const org = await OrganizationModel.findById(collaboration.orgId);
  const member = org?.members.find((m) => m.userId.toString() === auth.userId);
  if (!org || !member) {
    throw new AppError(403, "FORBIDDEN", "You do not belong to this collaboration organization");
  }

  if (allowedRoles && !allowedRoles.includes(member.role)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      `Requires organization role: ${allowedRoles.join(" or ")}`
    );
  }

  return { collaboration, org, orgRole: member.role };
}

/**
 * Single authoritative gateway for every `Collaboration.status` transition.
 * Validates against `ALLOWED_TRANSITIONS`, writes an audit entry atomically,
 * persists notifications, and dispatches realtime events.
 */
export async function transitionCollaboration(
  params: TransitionCollaborationParams
): Promise<{ fromStatus: CollaborationStatus; collaboration: CollaborationDocument }> {
  const collabId =
    typeof params.collaborationId === "string"
      ? assertObjectId(params.collaborationId, "collaborationId")
      : params.collaborationId;

  const actorObjId =
    params.actorId == null
      ? null
      : typeof params.actorId === "string"
        ? assertObjectId(params.actorId, "actorId")
        : params.actorId;

  const session = params.session ?? null;
  const existing = await CollaborationModel.findById(collabId).session(session);
  if (!existing) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }

  const fromStatus = existing.status;
  if (params.expectedFromStatus && fromStatus !== params.expectedFromStatus) {
    throw new InvalidTransitionError(fromStatus, params.toStatus);
  }
  if (!canTransition(fromStatus, params.toStatus)) {
    throw new InvalidTransitionError(fromStatus, params.toStatus);
  }

  const now = new Date();
  const updateDoc: Record<string, unknown> = {
    $set: {
      ...(params.set ?? {}),
      status: params.toStatus
    },
    $push: {
      ...(params.push ?? {}),
      auditTrail: {
        at: now,
        fromStatus,
        toStatus: params.toStatus,
        actorId: actorObjId,
        detail: params.detail
      }
    }
  };
  if (params.inc && Object.keys(params.inc).length > 0) {
    updateDoc.$inc = params.inc;
  }

  const updated = await CollaborationModel.findOneAndUpdate(
    { ...(params.filter ?? {}), _id: existing._id, status: fromStatus },
    updateDoc,
    { new: true, runValidators: true, session: session ?? undefined }
  );

  if (!updated) {
    const latest = await CollaborationModel.findById(existing._id).session(session);
    throw new InvalidTransitionError(latest?.status ?? fromStatus, params.toStatus);
  }

  if (params.notifications && params.notifications.length > 0) {
    const createdNotifs = await NotificationModel.create(
      params.notifications.map((n) => ({
        userId: n.userId,
        orgId: n.orgId ?? null,
        type: n.type,
        title: n.title,
        body: n.body,
        actionLabel: n.actionLabel ?? "View",
        link: n.link
      })),
      session ? { session } : undefined
    );

    if (params.emitRealtime !== false) {
      for (const notif of createdNotifs) {
        publishRealtimeEvent({
          event: "notification.created",
          userIds: [notif.userId.toString()],
          ...(notif.orgId ? { orgIds: [notif.orgId.toString()] } : {}),
          data: {
            id: notif._id.toString(),
            type: notif.type,
            title: notif.title,
            body: notif.body,
            link: notif.link
          }
        });
      }
    }
  }

  if (params.emitRealtime !== false) {
    publishRealtimeEvent({
      event: "collaboration.updated",
      userIds: [updated.creatorId.toString()],
      orgIds: [updated.orgId.toString()],
      data: {
        collaborationId: updated._id.toString(),
        campaignId: updated.campaignId.toString(),
        fromStatus,
        toStatus: params.toStatus
      }
    });
  }

  return { fromStatus, collaboration: updated };
}

export async function applyToCampaign(
  campaignIdRaw: string,
  auth: AuthenticatedContext,
  input: {
    pitch: string;
    selectedPlatform: string;
    contentFormat: string;
    proposedTurnaroundDays: number;
    publishWindow: string;
    featuredClipId?: string;
    shippingPreference: ProductShippingPreference;
    ratePreference: RatePreference;
    counterQuotePaise?: number;
    usageRightsAccepted: boolean;
    complianceConfirmed: true;
  }
) {
  if (auth.accountType !== "CREATOR") {
    throw new AppError(403, "FORBIDDEN", "Only Creator accounts may apply to campaigns");
  }

  const campaignId = assertObjectId(campaignIdRaw, "campaignId");
  const creatorId = assertObjectId(auth.userId, "creatorId");

  const campaign = await CampaignModel.findById(campaignId);
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign brief not found");
  }
  if (campaign.status !== "OPEN") {
    throw new AppError(
      409,
      "CAMPAIGN_NOT_OPEN",
      `Campaign is currently ${campaign.status} and is not accepting applications`
    );
  }
  if (campaign.applicationDeadline.getTime() < Date.now()) {
    throw new AppError(
      409,
      "APPLICATION_DEADLINE_PASSED",
      "The application deadline for this campaign has passed"
    );
  }
  if (campaign.slotsFilled >= campaign.slots) {
    throw new AppError(409, "CAMPAIGN_SLOTS_FULL", "All slots for this campaign are filled");
  }

  const duplicate = await CollaborationModel.exists({ campaignId: campaign._id, creatorId });
  if (duplicate) {
    throw new AppError(409, "DUPLICATE_APPLICATION", "You have already applied to this campaign");
  }

  const now = new Date();
  let created: CollaborationDocument;
  try {
    created = await CollaborationModel.create({
      campaignId: campaign._id,
      creatorId,
      orgId: campaign.orgId,
      pitch: input.pitch,
      selectedPlatform: input.selectedPlatform,
      contentFormat: input.contentFormat,
      proposedTurnaroundDays: input.proposedTurnaroundDays,
      publishWindow: input.publishWindow,
      featuredClipId: input.featuredClipId,
      shippingPreference: input.shippingPreference,
      ratePreference: input.ratePreference,
      counterQuotePaise: input.counterQuotePaise,
      usageRightsAccepted: input.usageRightsAccepted,
      complianceConfirmed: input.complianceConfirmed,
      status: "APPLIED",
      auditTrail: [
        {
          at: now,
          fromStatus: null,
          toStatus: "APPLIED",
          actorId: creatorId,
          detail: "Creator submitted campaign application"
        }
      ]
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new AppError(409, "DUPLICATE_APPLICATION", "You have already applied to this campaign");
    }
    throw err;
  }

  await CampaignModel.updateOne({ _id: campaign._id }, { $inc: { applicantCount: 1 } });

  return serializeCollaborationBase(created);
}

export async function listCreatorCollaborations(
  auth: AuthenticatedContext,
  query: { status?: CollaborationStatus; page: number; limit: number }
) {
  const creatorId = assertObjectId(auth.userId, "creatorId");
  const filter: FilterQuery<CollaborationDocument> = {
    creatorId,
    ...(query.status ? { status: query.status } : {})
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    CollaborationModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit),
    CollaborationModel.countDocuments(filter)
  ]);

  const campaignIds = Array.from(new Set(items.map((c) => c.campaignId.toString()))).map(
    (id) => new Types.ObjectId(id)
  );
  const orgIds = Array.from(new Set(items.map((c) => c.orgId.toString()))).map(
    (id) => new Types.ObjectId(id)
  );
  const collabIds = items.map((c) => c._id as Types.ObjectId);

  const [campaigns, orgs, invoices] = await Promise.all([
    CampaignModel.find({ _id: { $in: campaignIds } }).select("-conversionKey"),
    OrganizationModel.find({ _id: { $in: orgIds } }).select("name productCategory verified"),
    InvoiceModel.find({ collaborationId: { $in: collabIds } })
  ]);

  const orgMap = new Map(orgs.map((o) => [o._id.toString(), o]));
  const cmpMap = new Map(campaigns.map((c) => [c._id.toString(), c]));
  const invMap = new Map(invoices.map((i) => [i.collaborationId.toString(), i]));

  return {
    items: items.map((doc) => {
      const cmp = cmpMap.get(doc.campaignId.toString());
      const org = orgMap.get(doc.orgId.toString());
      const inv = invMap.get(doc._id.toString());
      return {
        ...serializeCollaborationBase(doc),
        lastBrandNudgeAt: undefined,
        campaign: cmp ? sanitizeCampaignSummary(cmp, org?.name) : null,
        organization: org
          ? {
              id: org._id.toString(),
              name: org.name,
              productCategory: org.productCategory,
              verified: org.verified
            }
          : null,
        invoice: serializeInvoiceSummary(inv)
      };
    }),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.limit))
  };
}

export async function getRoleScopedCollaboration(
  collabIdRaw: string,
  auth: AuthenticatedContext
) {
  const collabId = assertObjectId(collabIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }

  const [campaign, org, creator, invoice] = await Promise.all([
    CampaignModel.findById(collab.campaignId).select("-conversionKey"),
    OrganizationModel.findById(collab.orgId),
    UserModel.findById(collab.creatorId),
    InvoiceModel.findOne({ collaborationId: collab._id })
  ]);

  const isOwningCreator =
    auth.accountType === "CREATOR" && collab.creatorId.toString() === auth.userId;
  const isOrgMember =
    auth.accountType === "BRAND" &&
    Boolean(org?.members.some((m) => m.userId.toString() === auth.userId));

  if (!isOwningCreator && !isOrgMember) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this collaboration");
  }

  const base = serializeCollaborationBase(collab);
  if (isOwningCreator) {
    delete (base as Record<string, unknown>).lastBrandNudgeAt;
  }

  return {
    ...base,
    campaign: campaign ? sanitizeCampaignSummary(campaign, org?.name) : null,
    organization: org
      ? {
          id: org._id.toString(),
          name: org.name,
          slug: org.slug,
          productCategory: org.productCategory,
          verified: org.verified
        }
      : null,
    creator: creator ? buildPublicCreatorSummary(creator) : null,
    invoice: serializeInvoiceSummary(invoice)
  };
}

export async function screenCampaignApplicants(
  campaignIdRaw: string,
  auth: AuthenticatedContext,
  filters: {
    niche?: string;
    followerTier?: FollowerTier;
    minEngagement?: number;
    minReliability?: number;
    status?: CollaborationStatus;
    sort?: "newest" | "reliability" | "followers";
  }
) {
  const campaign = await assertCampaignOrgAccess(campaignIdRaw, auth);

  const query: FilterQuery<CollaborationDocument> = {
    campaignId: campaign._id,
    ...(filters.status ? { status: filters.status } : {})
  };

  const collabs = await CollaborationModel.find(query).sort({ createdAt: -1, _id: -1 });
  const creatorIds = Array.from(new Set(collabs.map((c) => c.creatorId.toString()))).map(
    (id) => new Types.ObjectId(id)
  );
  const creators = await UserModel.find({ _id: { $in: creatorIds } });
  const creatorMap = new Map(creators.map((u) => [u._id.toString(), u]));

  const normalizedNiche = filters.niche?.trim().toLowerCase();

  let enriched = collabs
    .map((doc) => {
      const creatorDoc = creatorMap.get(doc.creatorId.toString());
      if (!creatorDoc) return null;
      const creatorSummary = buildPublicCreatorSummary(creatorDoc);
      return {
        ...serializeCollaborationBase(doc),
        creator: creatorSummary
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (normalizedNiche) {
    enriched = enriched.filter((item) =>
      item.creator.niches.some((n) => n.toLowerCase() === normalizedNiche)
    );
  }
  if (filters.followerTier) {
    enriched = enriched.filter((item) => item.creator.followerTier === filters.followerTier);
  }
  if (typeof filters.minEngagement === "number") {
    enriched = enriched.filter(
      (item) => item.creator.maxEngagementRate >= filters.minEngagement!
    );
  }
  if (typeof filters.minReliability === "number") {
    enriched = enriched.filter(
      (item) => item.creator.reliabilityScore >= filters.minReliability!
    );
  }

  if (filters.sort === "reliability") {
    enriched.sort(
      (a, b) => b.creator.reliabilityScore - a.creator.reliabilityScore
    );
  } else if (filters.sort === "followers") {
    enriched.sort((a, b) => b.creator.totalFollowers - a.creator.totalFollowers);
  }

  return {
    items: enriched,
    total: enriched.length
  };
}

export async function listCampaignCollaborations(
  campaignIdRaw: string,
  auth: AuthenticatedContext,
  query: { status?: CollaborationStatus; page: number; limit: number }
) {
  const campaign = await assertCampaignOrgAccess(campaignIdRaw, auth);
  const filter: FilterQuery<CollaborationDocument> = {
    campaignId: campaign._id,
    ...(query.status ? { status: query.status } : {})
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    CollaborationModel.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit),
    CollaborationModel.countDocuments(filter)
  ]);

  const creatorIds = Array.from(new Set(items.map((c) => c.creatorId.toString()))).map(
    (id) => new Types.ObjectId(id)
  );
  const collabIds = items.map((c) => c._id as Types.ObjectId);
  const [creators, invoices] = await Promise.all([
    UserModel.find({ _id: { $in: creatorIds } }),
    InvoiceModel.find({ collaborationId: { $in: collabIds } })
  ]);

  const creatorMap = new Map(creators.map((u) => [u._id.toString(), u]));
  const invMap = new Map(invoices.map((i) => [i.collaborationId.toString(), i]));

  return {
    items: items.map((doc) => {
      const creatorDoc = creatorMap.get(doc.creatorId.toString());
      return {
        ...serializeCollaborationBase(doc),
        creator: creatorDoc ? buildPublicCreatorSummary(creatorDoc) : null,
        invoice: serializeInvoiceSummary(invMap.get(doc._id.toString()))
      };
    }),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.limit))
  };
}

export async function getPublicCreatorProfile(creatorIdRaw: string) {
  const creatorId = assertObjectId(creatorIdRaw, "creatorId");
  const user = await UserModel.findOne({ _id: creatorId, accountType: "CREATOR" });
  if (!user) {
    throw new AppError(404, "CREATOR_NOT_FOUND", "Creator profile not found");
  }

  return {
    creator: {
      ...buildPublicCreatorSummary(user),
      createdAt: user.createdAt
    }
  };
}

export async function acceptCollaboration(
  collabIdRaw: string,
  auth: AuthenticatedContext,
  env: AppEnv
) {
  const { collaboration, org } = await assertBrandCollaborationAccess(collabIdRaw, auth, [
    "OWNER",
    "CAMPAIGN_MANAGER"
  ]);

  if (!canTransition(collaboration.status, "ACCEPTED")) {
    throw new InvalidTransitionError(collaboration.status, "ACCEPTED");
  }

  const campaign = await CampaignModel.findById(collaboration.campaignId);
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
  }

  if (campaign.status !== "OPEN" && campaign.status !== "ACTIVE") {
    throw new AppError(
      409,
      "CAMPAIGN_NOT_ACTIVE",
      `Cannot accept applicants when campaign is in status ${campaign.status}`
    );
  }

  const lockPaise = campaign.payoutPerCreator + campaign.maxBonusPerCreator;
  const acceptedAt = new Date();
  const draftDueAt = new Date(
    acceptedAt.getTime() + campaign.draftTurnaroundDays * 86_400_000
  );

  const result = await runWithOptionalTransaction(async (session) => {
    let campaignReserved = false;
    let collabTransitioned = false;
    let escrowLockedDone = false;
    const invoiceId = new Types.ObjectId();

    try {
      // 1. Atomically claim one campaign slot and budget reservation
      const reservedCampaign = await CampaignModel.findOneAndUpdate(
        {
          _id: campaign._id,
          status: { $in: ["OPEN", "ACTIVE"] },
          $expr: {
            $and: [
              { $lt: ["$slotsFilled", "$slots"] },
              { $lte: [{ $add: ["$budgetCommitted", lockPaise] }, "$budgetTotal"] }
            ]
          }
        },
        {
          $inc: {
            slotsFilled: 1,
            budgetCommitted: lockPaise
          }
        },
        { new: true, session: session ?? undefined }
      );

      if (!reservedCampaign) {
        const latestCampaign = await CampaignModel.findById(campaign._id).session(session);
        if (!latestCampaign) {
          throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
        }
        if (latestCampaign.slotsFilled >= latestCampaign.slots) {
          throw new AppError(409, "CAMPAIGN_SLOTS_FULL", "Campaign slots are already full");
        }
        if (latestCampaign.budgetCommitted + lockPaise > latestCampaign.budgetTotal) {
          throw new AppError(
            400,
            "BUDGET_EXCEEDED",
            "Accepting this creator would exceed the campaign total budget"
          );
        }
        throw new AppError(
          409,
          "CAMPAIGN_NOT_ACTIVE",
          `Campaign is in status ${latestCampaign.status}`
        );
      }
      campaignReserved = true;

      // 2. Transition collaboration APPLIED -> ACCEPTED through the single state machine gateway
      const { collaboration: acceptedCollab } = await transitionCollaboration({
        collaborationId: collaboration._id,
        toStatus: "ACCEPTED",
        expectedFromStatus: "APPLIED",
        actorId: auth.userId,
        detail: `Brand accepted applicant and locked ${formatINR(lockPaise)} escrow`,
        set: {
          acceptedAt,
          draftDueAt,
          escrowLocked: lockPaise
        },
        session,
        emitRealtime: false
      });
      collabTransitioned = true;

      // 3. Atomically lock funds from org walletBalance into lockedBalance
      const walletResult = await lockEscrow({
        orgId: org._id,
        lockPaise,
        collaborationId: acceptedCollab._id,
        invoiceId,
        description: `Escrow locked for ${campaign.title} (${campaign.code})`,
        session
      });
      escrowLockedDone = true;

      // 4. Create initial LOCKED invoice
      const initialMath = calculateSettlementMath({
        baseAmountPaise: campaign.payoutPerCreator,
        verifiedClicks: 0,
        cpcRatePaise: campaign.cpcRate,
        maxBonusPaise: 0,
        escrowLockedPaise: lockPaise,
        tdsRate: env.TDS_RATE
      });

      const [invoice] = await InvoiceModel.create(
        [
          {
            _id: invoiceId,
            collaborationId: acceptedCollab._id,
            orgId: org._id,
            creatorId: acceptedCollab.creatorId,
            number: generateInvoiceNumber(),
            baseAmount: initialMath.baseAmountPaise,
            clickBonusAmount: 0,
            totalAmount: initialMath.grossTotalPaise,
            tdsRate: initialMath.tdsRate,
            tdsAmount: initialMath.tdsAmountPaise,
            netAmount: initialMath.netPayablePaise,
            status: "LOCKED",
            auditLog: [
              {
                at: acceptedAt,
                event: "ESCROW_LOCKED",
                detail: `Locked ${lockPaise} paise upon applicant acceptance`
              }
            ]
          }
        ],
        session ? { session } : undefined
      );

      if (!invoice) {
        throw new Error("Failed to create locked invoice");
      }

      return {
        collaboration: acceptedCollab,
        campaign: reservedCampaign,
        invoice,
        walletTransaction: walletResult.transaction,
        organization: walletResult.organization
      };
    } catch (err) {
      // Compensate multi-collection changes explicitly when running on standalone MongoDB
      if (!session) {
        if (escrowLockedDone) {
          await refundEscrow({
            orgId: org._id,
            lockPaise,
            collaborationId: collaboration._id,
            invoiceId,
            description: "Compensating rollback for failed creator acceptance"
          }).catch(() => undefined);
        }
        if (collabTransitioned) {
          await CollaborationModel.updateOne(
            { _id: collaboration._id, status: "ACCEPTED" },
            {
              $set: { status: "APPLIED", acceptedAt: null, draftDueAt: null, escrowLocked: 0 },
              $pop: { auditTrail: 1 }
            }
          ).catch(() => undefined);
        }
        if (campaignReserved) {
          await CampaignModel.updateOne(
            { _id: campaign._id },
            { $inc: { slotsFilled: -1, budgetCommitted: -lockPaise } }
          ).catch(() => undefined);
        }
      }
      throw err;
    }
  });

  // Notify Creator & dispatch realtime events after commit succeeds
  const creatorNotif = await NotificationModel.create({
    userId: result.collaboration.creatorId,
    orgId: org._id,
    type: "accepted",
    title: `Accepted · ${campaign.title}`,
    body: `Escrow locked (${formatINR(lockPaise)}). Submit Draft v1 before ${draftDueAt.toISOString().slice(0, 10)}.`,
    actionLabel: "Open Studio",
    link: `/creator/collaborations/${result.collaboration._id.toString()}`
  });

  publishRealtimeEvent({
    event: "collaboration.updated",
    userIds: [result.collaboration.creatorId.toString()],
    orgIds: [org._id.toString()],
    data: {
      collaborationId: result.collaboration._id.toString(),
      campaignId: campaign._id.toString(),
      fromStatus: "APPLIED",
      toStatus: "ACCEPTED"
    }
  });

  publishRealtimeEvent({
    event: "notification.created",
    userIds: [creatorNotif.userId.toString()],
    orgIds: [org._id.toString()],
    data: {
      id: creatorNotif._id.toString(),
      type: creatorNotif.type,
      title: creatorNotif.title,
      body: creatorNotif.body,
      link: creatorNotif.link
    }
  });

  return {
    collaboration: serializeCollaborationBase(result.collaboration),
    invoice: serializeInvoiceSummary(result.invoice),
    walletBalancePaise: result.organization.walletBalance,
    lockedBalancePaise: result.organization.lockedBalance,
    campaignSlotsFilled: result.campaign.slotsFilled,
    campaignBudgetCommittedPaise: result.campaign.budgetCommitted
  };
}

export async function rejectCollaboration(
  collabIdRaw: string,
  auth: AuthenticatedContext,
  reason?: string
) {
  const { collaboration } = await assertBrandCollaborationAccess(collabIdRaw, auth, [
    "OWNER",
    "CAMPAIGN_MANAGER"
  ]);

  const { collaboration: updated } = await transitionCollaboration({
    collaborationId: collaboration._id,
    toStatus: "REJECTED",
    expectedFromStatus: "APPLIED",
    actorId: auth.userId,
    detail: reason?.trim() || "Application declined by brand"
  });

  return {
    collaboration: serializeCollaborationBase(updated)
  };
}
