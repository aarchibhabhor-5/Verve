import crypto from "crypto";
import { Types } from "mongoose";
import { formatINR } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { logger } from "../../config/logger";
import { runWithOptionalTransaction } from "../../db/transactions";
import { sendTransactionalEmail } from "../../integrations/email";
import type { R2Service } from "../../integrations/r2";
import { publishRealtimeEvent } from "../../integrations/realtime";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  CollaborationModel,
  DemoPostModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel
} from "../../models";
import type { LifecycleQueueDispatcher } from "../../queues/lifecycle.queues";
import { assertObjectId } from "../../utils/http";
import type { AttributionCacheStore } from "../attribution/attribution.store";
import {
  assertBrandCollaborationAccess,
  serializeCollaborationBase,
  transitionCollaboration
} from "../collaborations/collaboration.service";
import {
  executeBreachRefund,
  executeEscrowSettlementUnlock,
  generateAndAttachInvoicePdf
} from "../settlement/settlement.service";
import {
  createDefaultProviderRegistry,
  detectLivePlatform,
  type ProviderRegistry
} from "./providers";

export interface VerificationDeps {
  env: AppEnv;
  lifecycleQueues: LifecycleQueueDispatcher;
  providers?: ProviderRegistry;
  r2?: R2Service;
  attributionStore?: AttributionCacheStore;
}

export async function createDemoPost(params: {
  title: string;
  caption: string;
  privacyStatus: "public" | "private";
  env: AppEnv;
}) {
  const postId = `demo-${crypto.randomBytes(4).toString("hex")}`;
  const doc = await DemoPostModel.create({
    postId,
    title: params.title,
    caption: params.caption,
    privacyStatus: params.privacyStatus,
    deleted: false,
    deletedAt: null
  });
  const baseOrigin = params.env.API_ORIGIN.replace(/\/+$/, "");
  return {
    id: doc.postId,
    title: doc.title,
    caption: doc.caption,
    privacyStatus: doc.privacyStatus,
    deleted: doc.deleted,
    url: `${baseOrigin}/demo-post/${doc.postId}`
  };
}

export async function deleteDemoPost(postId: string) {
  const updated = await DemoPostModel.findOneAndUpdate(
    { postId },
    { $set: { deleted: true, deletedAt: new Date() } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(404, "DEMO_POST_NOT_FOUND", `Demo post ${postId} not found`);
  }
  return {
    id: updated.postId,
    deleted: updated.deleted,
    deletedAt: updated.deletedAt
  };
}

export async function updateDemoPost(
  postId: string,
  updates: {
    title?: string;
    caption?: string;
    privacyStatus?: "public" | "private";
    deleted?: boolean;
  }
) {
  const setFields: Record<string, unknown> = {};
  if (updates.title !== undefined) setFields.title = updates.title;
  if (updates.caption !== undefined) setFields.caption = updates.caption;
  if (updates.privacyStatus !== undefined) setFields.privacyStatus = updates.privacyStatus;
  if (updates.deleted !== undefined) {
    setFields.deleted = updates.deleted;
    setFields.deletedAt = updates.deleted ? new Date() : null;
  }

  const updated = await DemoPostModel.findOneAndUpdate(
    { postId },
    { $set: setFields },
    { new: true }
  );
  if (!updated) {
    throw new AppError(404, "DEMO_POST_NOT_FOUND", `Demo post ${postId} not found`);
  }
  return updated;
}

export async function getPublicDemoPost(postId: string) {
  const doc = await DemoPostModel.findOne({ postId });
  if (!doc || doc.deleted) {
    return null;
  }
  return {
    id: doc.postId,
    title: doc.title,
    caption: doc.caption,
    privacyStatus: doc.privacyStatus,
    deleted: false
  };
}

/**
 * Step 8.1: Submits live post URL synchronously verifying platform, public availability,
 * required mentions/hashtags, and `#ad`. Keeps status `APPROVED_TO_POST` on failure.
 */
export async function submitLivePost(params: {
  collabIdRaw: string;
  url: string;
  auth: AuthenticatedContext;
  deps: VerificationDeps;
}) {
  if (params.auth.accountType !== "CREATOR") {
    throw new AppError(403, "FORBIDDEN", "Only Creator accounts may submit live posts");
  }

  const collabId = assertObjectId(params.collabIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }
  if (collab.creatorId.toString() !== params.auth.userId) {
    throw new AppError(403, "FORBIDDEN", "You do not own this collaboration");
  }
  if (collab.status !== "APPROVED_TO_POST") {
    throw new AppError(
      409,
      "INVALID_COLLABORATION_STATE",
      `Live post URL can only be submitted in APPROVED_TO_POST status (current: ${collab.status})`
    );
  }

  const platform = detectLivePlatform(params.url);
  if (!platform) {
    throw new AppError(
      400,
      "UNSUPPORTED_PLATFORM",
      "URL must point to YouTube, Instagram (if enabled), or /demo-post/:id"
    );
  }
  if (platform === "INSTAGRAM" && !params.deps.env.ENABLE_INSTAGRAM) {
    throw new AppError(
      400,
      "PLATFORM_DISABLED",
      "Instagram live verification is behind ENABLE_INSTAGRAM feature flag"
    );
  }

  const campaign = await CampaignModel.findById(collab.campaignId);
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
  }

  const registry = params.deps.providers ?? createDefaultProviderRegistry(params.deps.env);
  const provider = registry[platform];
  const check = await provider.check(params.url, {
    mentions: campaign.requiredTags.mentions ?? [],
    hashtags: campaign.requiredTags.hashtags ?? ["#ad"]
  });

  if (check.outcome !== "OK") {
    throw new AppError(
      400,
      "POST_VERIFICATION_FAILED",
      check.detail || "Initial live post compliance check failed",
      {
        outcome: check.outcome,
        httpStatus: check.httpStatus,
        reasons: check.failureReasons ?? [check.detail]
      }
    );
  }

  const now = new Date();
  const nextCheckAt = new Date(now.getTime() + params.deps.env.VERIFY_INTERVAL_MS);

  const org = await OrganizationModel.findById(collab.orgId).select("members");
  const brandRecipients = (org?.members ?? [])
    .filter((m) => m.role === "OWNER" || m.role === "CAMPAIGN_MANAGER")
    .map((m) => ({
      userId: m.userId,
      orgId: collab.orgId,
      type: "verify" as const,
      title: `Live Monitoring Started · ${campaign.title}`,
      body: `Creator submitted compliant live ${platform} post. Day 1/${campaign.liveDurationDays} scheduled.`,
      actionLabel: "Track Deal",
      link: `/brand/campaigns/${campaign._id.toString()}`
    }));

  const { collaboration: updated } = await transitionCollaboration({
    collaborationId: collab._id,
    toStatus: "LIVE_MONITORING",
    expectedFromStatus: "APPROVED_TO_POST",
    actorId: params.auth.userId,
    detail: `Live post (${platform}) passed initial compliance check; monitoring ${campaign.liveDurationDays} days`,
    set: {
      livePostUrl: params.url,
      livePlatform: platform,
      monitoringStartedAt: now,
      contractedDays: campaign.liveDurationDays,
      daysVerified: 0,
      nextCheckAt
    },
    push: {
      verificationLogs: {
        checkedAt: now,
        dayNumber: 0,
        outcome: "OK",
        captionMatched: true,
        httpStatus: check.httpStatus,
        detail: `Initial check passed: ${check.detail}`
      }
    },
    notifications: brandRecipients
  });

  const { jobId } = await params.deps.lifecycleQueues.enqueueVerification(
    { collaborationId: updated._id.toString(), dayNumber: 1 },
    params.deps.env.VERIFY_INTERVAL_MS
  );

  return {
    collaboration: serializeCollaborationBase(updated),
    initialCheck: check,
    nextJobId: jobId
  };
}

/**
 * Step 8.2: Idempotent scheduled verification processor supporting Day 1..N checks,
 * transient error backoff retries (never breach), 60s confirmation re-checks, and confirmed breach handling.
 */
export async function processVerificationJob(
  data: { collaborationId: string; dayNumber: number; isConfirmCheck?: boolean },
  deps: VerificationDeps
): Promise<{
  skipped?: boolean;
  reason?: string;
  outcome?: string;
  daysVerified?: number;
  breached?: boolean;
  settlementQueued?: boolean;
  confirmationQueued?: boolean;
}> {
  const collabId = assertObjectId(data.collaborationId, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    return { skipped: true, reason: "COLLABORATION_NOT_FOUND" };
  }

  if (collab.status !== "LIVE_MONITORING") {
    return { skipped: true, reason: `NOT_LIVE_MONITORING_${collab.status}` };
  }

  // Strict idempotency guard: duplicate or out-of-order day checks become safe no-ops
  if (data.dayNumber !== collab.daysVerified + 1) {
    return {
      skipped: true,
      reason: `STALE_DAY_${data.dayNumber}_EXPECTED_${collab.daysVerified + 1}`
    };
  }

  if (!collab.livePostUrl || !collab.livePlatform) {
    return { skipped: true, reason: "MISSING_LIVE_POST_URL" };
  }

  const campaign = await CampaignModel.findById(collab.campaignId);
  if (!campaign) {
    return { skipped: true, reason: "CAMPAIGN_NOT_FOUND" };
  }

  const registry = deps.providers ?? createDefaultProviderRegistry(deps.env);
  const provider = registry[collab.livePlatform];
  const check = await provider.check(collab.livePostUrl, {
    mentions: campaign.requiredTags.mentions ?? [],
    hashtags: campaign.requiredTags.hashtags ?? ["#ad"]
  });

  const now = new Date();

  // Transient error: throw so BullMQ retries with backoff; never breach
  if (check.outcome === "TRANSIENT_ERROR") {
    await CollaborationModel.updateOne(
      { _id: collab._id, status: "LIVE_MONITORING" },
      {
        $push: {
          verificationLogs: {
            checkedAt: now,
            dayNumber: data.dayNumber,
            outcome: "TRANSIENT_ERROR",
            captionMatched: false,
            httpStatus: check.httpStatus,
            detail: check.detail
          }
        }
      }
    );
    throw new Error(`Transient verification error on Day ${data.dayNumber}: ${check.detail}`);
  }

  // Passing audit check
  if (check.outcome === "OK") {
    const newDaysVerified = collab.daysVerified + 1;
    const isComplete = newDaysVerified >= collab.contractedDays;
    const nextCheckAt = isComplete
      ? null
      : new Date(now.getTime() + deps.env.VERIFY_INTERVAL_MS);

    const updated = await CollaborationModel.findOneAndUpdate(
      {
        _id: collab._id,
        status: "LIVE_MONITORING",
        daysVerified: data.dayNumber - 1
      },
      {
        $set: {
          daysVerified: newDaysVerified,
          nextCheckAt
        },
        $push: {
          verificationLogs: {
            checkedAt: now,
            dayNumber: data.dayNumber,
            outcome: "OK",
            captionMatched: true,
            httpStatus: check.httpStatus,
            detail: check.detail
          }
        }
      },
      { new: true }
    );

    if (!updated) {
      return { skipped: true, reason: "CONCURRENT_STATE_CHANGE" };
    }

    publishRealtimeEvent({
      event: "verification.checked",
      userIds: [updated.creatorId.toString()],
      orgIds: [updated.orgId.toString()],
      data: {
        collaborationId: updated._id.toString(),
        dayNumber: data.dayNumber,
        daysVerified: newDaysVerified,
        contractedDays: updated.contractedDays,
        outcome: "OK"
      }
    });

    if (isComplete) {
      await deps.lifecycleQueues.enqueueSettlement({
        collaborationId: updated._id.toString()
      });
      return {
        outcome: "OK",
        daysVerified: newDaysVerified,
        settlementQueued: true
      };
    }

    await deps.lifecycleQueues.enqueueVerification(
      { collaborationId: updated._id.toString(), dayNumber: newDaysVerified + 1 },
      deps.env.VERIFY_INTERVAL_MS
    );

    return {
      outcome: "OK",
      daysVerified: newDaysVerified,
      settlementQueued: false
    };
  }

  // First negative signal -> schedule 60s confirmation re-check instead of premature breach
  if (!data.isConfirmCheck) {
    const confirmAt = new Date(now.getTime() + deps.env.VERIFY_CONFIRM_DELAY_MS);
    await CollaborationModel.updateOne(
      { _id: collab._id, status: "LIVE_MONITORING" },
      {
        $set: { nextCheckAt: confirmAt },
        $push: {
          verificationLogs: {
            checkedAt: now,
            dayNumber: data.dayNumber,
            outcome: check.outcome,
            captionMatched: check.captionMatched,
            httpStatus: check.httpStatus,
            detail: `Initial negative check (${check.outcome}) — scheduling confirmation re-check`
          }
        }
      }
    );

    await deps.lifecycleQueues.enqueueVerification(
      {
        collaborationId: collab._id.toString(),
        dayNumber: data.dayNumber,
        isConfirmCheck: true
      },
      deps.env.VERIFY_CONFIRM_DELAY_MS
    );

    return {
      outcome: check.outcome,
      confirmationQueued: true,
      breached: false
    };
  }

  // Confirmed breach after 60s re-check!
  const breachReason = `${check.outcome}: ${check.detail}`;
  const [org, creator] = await Promise.all([
    OrganizationModel.findById(collab.orgId).select("members name"),
    UserModel.findById(collab.creatorId).select("email name creatorProfile.reliabilityScore")
  ]);

  const brandMembers = (org?.members ?? []).filter(
    (m) => m.role === "OWNER" || m.role === "CAMPAIGN_MANAGER" || m.role === "FINANCE_REVIEWER"
  );

  const brandNotifications = brandMembers.map((m) => ({
    userId: m.userId,
    orgId: collab.orgId,
    type: "breach" as const,
    title: `Breach Detected · ${campaign.title}`,
    body: `Day ${data.dayNumber}/${collab.contractedDays} failed confirmation (${check.outcome}). Payout frozen.`,
    actionLabel: "Resolve Escrow",
    link: "/brand/wallet"
  }));

  const { collaboration: breachedCollab } = await transitionCollaboration({
    collaborationId: collab._id,
    toStatus: "BREACHED",
    expectedFromStatus: "LIVE_MONITORING",
    actorId: null,
    detail: `Confirmed breach on Day ${data.dayNumber}: ${breachReason}`,
    set: {
      nextCheckAt: null,
      breach: {
        reason: breachReason,
        at: now,
        resolution: null
      }
    },
    push: {
      verificationLogs: {
        checkedAt: now,
        dayNumber: data.dayNumber,
        outcome: check.outcome,
        captionMatched: check.captionMatched,
        httpStatus: check.httpStatus,
        detail: `Confirmed failure: ${check.detail}`
      }
    },
    notifications: [
      ...brandNotifications,
      {
        userId: collab.creatorId,
        orgId: collab.orgId,
        type: "breach",
        title: `Compliance Breach · ${campaign.title}`,
        body: `Confirmed ${check.outcome} on Day ${data.dayNumber}. Payout is frozen pending review.`,
        actionLabel: "Open Studio",
        link: `/creator/collaborations/${collab._id.toString()}`
      }
    ]
  });

  // Cancel pending verification jobs and freeze invoice audit trail
  await deps.lifecycleQueues
    .cancelPendingVerifications(collab._id.toString())
    .catch((err) => logger.warn({ err }, "Failed canceling pending verification jobs on breach"));

  await InvoiceModel.updateOne(
    { collaborationId: collab._id, status: "LOCKED" },
    {
      $push: {
        auditLog: {
          at: now,
          event: "BREACH_FROZEN",
          detail: `Payout frozen due to confirmed ${breachReason}`
        }
      }
    }
  );

  // Penalize creator reliability score
  if (creator) {
    const currentScore = creator.creatorProfile?.reliabilityScore ?? 95;
    const penalizedScore = Math.max(0, currentScore - 15);
    await UserModel.updateOne(
      { _id: creator._id },
      {
        $set: { "creatorProfile.reliabilityScore": penalizedScore },
        $inc: { "creatorProfile.stats.breached": 1 }
      }
    );
  }

  publishRealtimeEvent({
    event: "breach.detected",
    userIds: [collab.creatorId.toString()],
    orgIds: [collab.orgId.toString()],
    data: {
      collaborationId: breachedCollab._id.toString(),
      campaignId: campaign._id.toString(),
      dayNumber: data.dayNumber,
      reason: breachReason
    }
  });

  // Send transactional alert emails to brand Owners
  const ownerIds = brandMembers.filter((m) => m.role === "OWNER").map((m) => m.userId);
  if (ownerIds.length > 0) {
    const owners = await UserModel.find({ _id: { $in: ownerIds } }).select("email");
    for (const owner of owners) {
      if (owner.email) {
        await sendTransactionalEmail(
          {
            to: owner.email,
            subject: `[Verve Breach Alert] ${campaign.title}`,
            text: `Live post verification failed confirmation on Day ${data.dayNumber} (${breachReason}). Escrow remains frozen pending Refund or Release in Wallet.`,
            html: `<p>Live post verification failed confirmation on Day ${data.dayNumber} (<strong>${breachReason}</strong>). Escrow remains frozen pending resolution in your Brand Wallet.</p>`
          },
          deps.env
        );
      }
    }
  }

  return {
    outcome: check.outcome,
    breached: true
  };
}

/** `POST /api/v1/collaborations/:id/verify-now` for DEMO_MODE or Brand Owner triggers. */
export async function verifyCollaborationNow(params: {
  collabIdRaw: string;
  auth: AuthenticatedContext;
  deps: VerificationDeps;
}) {
  const collabId = assertObjectId(params.collabIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }

  const isOwningCreator =
    params.auth.accountType === "CREATOR" && collab.creatorId.toString() === params.auth.userId;

  let orgRole: string | null = null;
  if (params.auth.accountType === "BRAND") {
    const org = await OrganizationModel.findById(collab.orgId).select("members");
    const member = org?.members.find((m) => m.userId.toString() === params.auth.userId);
    orgRole = member?.role ?? null;
  }

  const isBrandMember = orgRole !== null;
  if (!isOwningCreator && !isBrandMember) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this collaboration");
  }
  if (!params.deps.env.DEMO_MODE && orgRole !== "OWNER") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only Brand Owner (or DEMO_MODE=true participants) may trigger immediate verification"
    );
  }

  if (collab.status !== "LIVE_MONITORING") {
    throw new AppError(
      409,
      "INVALID_COLLABORATION_STATE",
      `Cannot trigger verification when collaboration is in status ${collab.status}`
    );
  }

  const nextDay = collab.daysVerified + 1;
  const lastLogForDay = [...collab.verificationLogs]
    .reverse()
    .find((l) => l.dayNumber === nextDay);
  const pendingConfirm =
    Boolean(lastLogForDay) &&
    lastLogForDay!.outcome !== "OK" &&
    lastLogForDay!.outcome !== "TRANSIENT_ERROR";

  const result = await processVerificationJob(
    {
      collaborationId: collab._id.toString(),
      dayNumber: nextDay,
      isConfirmCheck: pendingConfirm
    },
    params.deps
  );

  const refreshed = await CollaborationModel.findById(collab._id);
  return {
    result,
    collaboration: refreshed ? serializeCollaborationBase(refreshed) : null
  };
}

/** `POST /api/v1/collaborations/:id/resolve-breach` (Owner or Finance Reviewer: REFUND vs RELEASE). */
export async function resolveBreach(params: {
  collabIdRaw: string;
  action: "REFUND" | "RELEASE";
  auth: AuthenticatedContext;
  deps: VerificationDeps;
}) {
  const { collaboration } = await assertBrandCollaborationAccess(params.collabIdRaw, params.auth, [
    "OWNER",
    "FINANCE_REVIEWER"
  ]);

  if (collaboration.status !== "BREACHED") {
    throw new AppError(
      409,
      "INVALID_COLLABORATION_STATE",
      `Collaboration must be BREACHED to resolve breach (current: ${collaboration.status})`
    );
  }
  if (collaboration.breach.resolution !== null) {
    throw new AppError(
      409,
      "BREACH_ALREADY_RESOLVED",
      `Breach already resolved as ${collaboration.breach.resolution}`
    );
  }

  const invoice = await InvoiceModel.findOne({ collaborationId: collaboration._id });
  if (!invoice) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Locked escrow invoice not found");
  }
  if (invoice.status !== "LOCKED") {
    throw new AppError(
      409,
      "INVALID_INVOICE_STATE",
      `Escrow invoice must be LOCKED (current: ${invoice.status})`
    );
  }

  const campaign = await CampaignModel.findById(collaboration.campaignId);
  if (!campaign) {
    throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
  }

  const actorObjId = assertObjectId(params.auth.userId, "userId");
  const now = new Date();

  const resolved = await runWithOptionalTransaction(async (session) => {
    if (params.action === "REFUND") {
      const voidedInvoice = await executeBreachRefund({
        collaboration,
        invoice,
        session
      });

      const updatedCollab = await CollaborationModel.findOneAndUpdate(
        { _id: collaboration._id, status: "BREACHED", "breach.resolution": null },
        {
          $set: { "breach.resolution": "REFUNDED" },
          $push: {
            auditTrail: {
              at: now,
              fromStatus: "BREACHED",
              toStatus: "BREACHED",
              actorId: actorObjId,
              detail: `Brand resolved breach with REFUND; invoice ${voidedInvoice.number} VOID`
            }
          }
        },
        { new: true, session: session ?? undefined }
      );

      if (!updatedCollab) {
        throw new AppError(409, "BREACH_ALREADY_RESOLVED", "Breach resolved concurrently");
      }

      return { collaboration: updatedCollab, invoice: voidedInvoice };
    }

    // Manual override RELEASE -> unlock invoice per contracted math
    const { invoice: unlockedInvoice } = await executeEscrowSettlementUnlock({
      collaboration,
      campaign,
      invoice,
      verifiedClicks: collaboration.verifiedClicks,
      tdsRate: params.deps.env.TDS_RATE,
      actorId: actorObjId,
      detail: `Brand override released breached escrow for ${invoice.number}`,
      invoiceEvent: "BREACH_RELEASE_OVERRIDE",
      transitionToCompleted: false,
      session
    });

    const updatedCollab = await CollaborationModel.findOneAndUpdate(
      { _id: collaboration._id, status: "BREACHED", "breach.resolution": null },
      {
        $set: { "breach.resolution": "RELEASED" },
        $push: {
          auditTrail: {
            at: now,
            fromStatus: "BREACHED",
            toStatus: "BREACHED",
            actorId: actorObjId,
            detail: `Brand resolved breach via manual RELEASE override; invoice ${unlockedInvoice.number} UNLOCKED`
          }
        }
      },
      { new: true, session: session ?? undefined }
    );

    if (!updatedCollab) {
      throw new AppError(409, "BREACH_ALREADY_RESOLVED", "Breach resolved concurrently");
    }

    return { collaboration: updatedCollab, invoice: unlockedInvoice };
  });

  if (params.action === "RELEASE" && params.deps.r2) {
    await generateAndAttachInvoicePdf({
      invoiceId: resolved.invoice._id,
      r2: params.deps.r2
    }).catch((err) => logger.warn({ err }, "PDF generation after breach release override deferred"));
  }

  const creatorNotif = await NotificationModel.create({
    userId: collaboration.creatorId,
    orgId: collaboration.orgId,
    type: params.action === "RELEASE" ? "payout" : "breach",
    title:
      params.action === "RELEASE"
        ? `Payout Released · ${resolved.invoice.number}`
        : `Escrow Voided · ${resolved.invoice.number}`,
    body:
      params.action === "RELEASE"
        ? `Brand manually released ${formatINR(resolved.invoice.netAmount)} net settlement.`
        : `Breached escrow was refunded to the brand (${resolved.invoice.number} voided).`,
    actionLabel: params.action === "RELEASE" ? "Earnings" : "Open Studio",
    link:
      params.action === "RELEASE"
        ? "/creator/earnings"
        : `/creator/collaborations/${collaboration._id.toString()}`
  });

  publishRealtimeEvent({
    event: "notification.created",
    userIds: [creatorNotif.userId.toString()],
    orgIds: [collaboration.orgId.toString()],
    data: {
      id: creatorNotif._id.toString(),
      type: creatorNotif.type,
      title: creatorNotif.title,
      body: creatorNotif.body,
      link: creatorNotif.link
    }
  });

  return {
    collaboration: serializeCollaborationBase(resolved.collaboration),
    invoice: resolved.invoice
  };
}
