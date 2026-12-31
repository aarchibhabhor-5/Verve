import fs from "fs";
import os from "os";
import path from "path";
import { Types, type ClientSession } from "mongoose";
import { calculateSettlementMath, formatINR } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { logger } from "../../config/logger";
import { runWithOptionalTransaction } from "../../db/transactions";
import { sendTransactionalEmail } from "../../integrations/email";
import { buildInvoicePdfBuffer } from "../../integrations/pdfGenerator";
import type { R2Service } from "../../integrations/r2";
import { publishRealtimeEvent } from "../../integrations/realtime";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  ClickEventModel,
  CollaborationModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  type CampaignDocument,
  type CollaborationDocument,
  type InvoiceDocument
} from "../../models";
import { assertObjectId } from "../../utils/http";
import type { AttributionCacheStore } from "../attribution/attribution.store";
import { transitionCollaboration } from "../collaborations/collaboration.service";
import { getAuthorizedInvoice } from "../invoices/invoice.service";
import {
  recordPayoutTransaction,
  refundEscrow,
  releaseSettlementEscrow
} from "../wallet/wallet.service";

export interface SettlementDeps {
  env: AppEnv;
  r2: R2Service;
  attributionStore?: AttributionCacheStore;
  throwOnPdfFailure?: boolean;
}

async function resolveCombinedVerifiedClicks(
  collab: CollaborationDocument,
  store?: AttributionCacheStore
): Promise<number> {
  const [redisCounts, persistedUniqueCount] = await Promise.all([
    store
      ? store.getClickCounters(collab._id.toString()).catch(() => ({ total: 0, unique: 0, bot: 0 }))
      : Promise.resolve({ total: 0, unique: 0, bot: 0 }),
    ClickEventModel.countDocuments({
      collaborationId: collab._id,
      isBot: false,
      isUnique: true
    })
  ]);

  return Math.max(collab.verifiedClicks, redisCounts.unique, persistedUniqueCount);
}

/**
 * Shared atomic escrow release + invoice unlock core used by both automatic settlement
 * completion (`LIVE_MONITORING -> COMPLETED`) and manual breach override (`RELEASE`).
 */
export async function executeEscrowSettlementUnlock(params: {
  collaboration: CollaborationDocument;
  campaign: CampaignDocument;
  invoice: InvoiceDocument;
  verifiedClicks: number;
  tdsRate: number;
  actorId: Types.ObjectId | null;
  detail: string;
  invoiceEvent: string;
  transitionToCompleted: boolean;
  session: ClientSession | null;
}): Promise<{ invoice: InvoiceDocument; collaboration: CollaborationDocument }> {
  const isAffiliateCpc = params.campaign.compensationType === "AFFILIATE_CPC";
  const math = calculateSettlementMath({
    baseAmountPaise: params.campaign.payoutPerCreator,
    verifiedClicks: params.verifiedClicks,
    cpcRatePaise: isAffiliateCpc ? params.campaign.cpcRate : 0,
    maxBonusPaise: isAffiliateCpc ? params.campaign.maxBonusPerCreator : 0,
    escrowLockedPaise: params.collaboration.escrowLocked,
    tdsRate: params.tdsRate
  });

  const now = new Date();
  let completedCollab = params.collaboration;

  if (params.transitionToCompleted) {
    const res = await transitionCollaboration({
      collaborationId: params.collaboration._id,
      toStatus: "COMPLETED",
      expectedFromStatus: "LIVE_MONITORING",
      actorId: params.actorId,
      detail: params.detail,
      set: {
        verifiedClicks: params.verifiedClicks,
        nextCheckAt: null
      },
      session: params.session,
      emitRealtime: false
    });
    completedCollab = res.collaboration;
  }

  let escrowReleasedDone = false;
  try {
    await releaseSettlementEscrow({
      orgId: params.collaboration.orgId,
      lockPaise: params.collaboration.escrowLocked,
      totalPayablePaise: math.grossTotalPaise,
      collaborationId: params.collaboration._id,
      invoiceId: params.invoice._id,
      description: `Settlement unlock ${params.invoice.number} (gross ${math.grossTotalPaise}p, excess returned ${math.excessRefundPaise}p)`,
      session: params.session
    });
    escrowReleasedDone = true;

    const updatedInvoice = await InvoiceModel.findOneAndUpdate(
      { _id: params.invoice._id, status: "LOCKED" },
      {
        $set: {
          baseAmount: math.baseAmountPaise,
          clickBonusAmount: math.clickBonusPaise,
          totalAmount: math.grossTotalPaise,
          tdsRate: math.tdsRate,
          tdsAmount: math.tdsAmountPaise,
          netAmount: math.netPayablePaise,
          status: "UNLOCKED"
        },
        $push: {
          auditLog: {
            at: now,
            event: params.invoiceEvent,
            detail: `Unlocked gross ${math.grossTotalPaise}p (base ${math.baseAmountPaise}p + bonus ${math.clickBonusPaise}p, TDS ${math.tdsAmountPaise}p, net ${math.netPayablePaise}p)`
          }
        }
      },
      { new: true, session: params.session ?? undefined }
    );

    if (!updatedInvoice) {
      throw new AppError(409, "INVOICE_CONCURRENT_MODIFICATION", "Invoice is no longer LOCKED");
    }

    if (math.excessRefundPaise > 0) {
      await CampaignModel.updateOne(
        { _id: params.campaign._id },
        { $inc: { budgetCommitted: -math.excessRefundPaise } },
        params.session ? { session: params.session } : undefined
      );
    }

    return { invoice: updatedInvoice, collaboration: completedCollab };
  } catch (err) {
    if (!params.session) {
      if (escrowReleasedDone) {
        // Return locked balance / undo release cleanly in compensation fallback
        await OrganizationModel.updateOne(
          { _id: params.collaboration.orgId },
          {
            $inc: {
              walletBalance: -math.excessRefundPaise,
              lockedBalance: params.collaboration.escrowLocked
            }
          }
        ).catch(() => undefined);
      }
      if (params.transitionToCompleted) {
        await CollaborationModel.updateOne(
          { _id: params.collaboration._id, status: "COMPLETED" },
          {
            $set: { status: "LIVE_MONITORING" },
            $pop: { auditTrail: 1 }
          }
        ).catch(() => undefined);
      }
    }
    throw err;
  }
}

/** Generates invoice + Sec 194J campaign audit PDF via pdfkit and archives it to R2 independently. */
export async function generateAndAttachInvoicePdf(params: {
  invoiceId: Types.ObjectId | string;
  r2: R2Service;
}): Promise<{ pdfKey: string; buffer: Buffer }> {
  const id =
    typeof params.invoiceId === "string"
      ? assertObjectId(params.invoiceId, "invoiceId")
      : params.invoiceId;

  const invoice = await InvoiceModel.findById(id);
  if (!invoice) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
  }

  const [collab, org, creator] = await Promise.all([
    CollaborationModel.findById(invoice.collaborationId),
    OrganizationModel.findById(invoice.orgId).select("name slug"),
    UserModel.findById(invoice.creatorId).select("name creatorProfile")
  ]);

  const campaign = collab
    ? await CampaignModel.findById(collab.campaignId).select("title code compensationType cpcRate")
    : null;

  const pdfBuffer = await buildInvoicePdfBuffer({
    invoiceNumber: invoice.number,
    invoiceStatus: invoice.status,
    issuedAt: invoice.updatedAt ?? invoice.createdAt ?? new Date(),
    brandName: org?.name ?? "Verified Brand",
    brandSlug: org?.slug ?? "brand",
    creatorName: creator?.creatorProfile?.displayName ?? creator?.name ?? "Creator",
    creatorHandle: creator?.creatorProfile?.handles?.[0]?.handle,
    creatorPanMasked: creator?.creatorProfile?.payoutDetails?.panMasked,
    campaignTitle: campaign?.title ?? "Campaign Collaboration",
    campaignCode: campaign?.code ?? "CAMPAIGN",
    compensationType: campaign?.compensationType ?? "FIXED",
    baseAmountPaise: invoice.baseAmount,
    clickBonusPaise: invoice.clickBonusAmount,
    verifiedClicks: collab?.verifiedClicks ?? 0,
    cpcRatePaise: campaign?.cpcRate ?? 0,
    grossTotalPaise: invoice.totalAmount,
    tdsRate: invoice.tdsRate,
    tdsAmountPaise: invoice.tdsAmount,
    netPayablePaise: invoice.netAmount,
    verificationLogs: collab?.verificationLogs ?? [],
    auditTrail: collab?.auditTrail ?? []
  });

  const pdfKey = `invoices/${invoice.orgId.toString()}/${invoice.number}.pdf`;
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "verve-pdf-"));
  const tmpFile = path.join(tmpDir, `${invoice.number}.pdf`);
  try {
    await fs.promises.writeFile(tmpFile, pdfBuffer);
    await params.r2.uploadFile(pdfKey, tmpFile, "application/pdf");
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }

  await InvoiceModel.updateOne({ _id: invoice._id }, { $set: { pdfKey } });
  return { pdfKey, buffer: pdfBuffer };
}

/**
 * Pipeline 2 worker: atomically unlocks escrow + sets COMPLETED, updates creator stats,
 * sends notifications, and archives the Sec 194J PDF independently so PDF errors never roll back settlement.
 */
export async function processSettlementJob(
  collaborationIdRaw: string,
  deps: SettlementDeps
): Promise<{ skipped?: boolean; reason?: string; invoiceId?: string; pdfKey?: string }> {
  const collabId = assertObjectId(collaborationIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    return { skipped: true, reason: "COLLABORATION_NOT_FOUND" };
  }

  const invoice = await InvoiceModel.findOne({ collaborationId: collab._id });
  if (!invoice) {
    return { skipped: true, reason: "INVOICE_NOT_FOUND" };
  }

  // Already unlocked/paid and PDF archived -> strict idempotent no-op
  if ((invoice.status === "UNLOCKED" || invoice.status === "PAID") && invoice.pdfKey) {
    return { skipped: true, reason: "ALREADY_SETTLED", invoiceId: invoice._id.toString() };
  }

  let unlockedInvoice: InvoiceDocument = invoice;
  let freshlyUnlocked = false;

  if (invoice.status === "LOCKED") {
    if (collab.status !== "LIVE_MONITORING") {
      return {
        skipped: true,
        reason: `INVALID_COLLAB_STATE_${collab.status}`,
        invoiceId: invoice._id.toString()
      };
    }

    const campaign = await CampaignModel.findById(collab.campaignId);
    if (!campaign) {
      throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
    }

    const verifiedClicks = await resolveCombinedVerifiedClicks(collab, deps.attributionStore);

    const txResult = await runWithOptionalTransaction(async (session) => {
      return executeEscrowSettlementUnlock({
        collaboration: collab,
        campaign,
        invoice,
        verifiedClicks,
        tdsRate: deps.env.TDS_RATE,
        actorId: null,
        detail: `Verified ${collab.daysVerified}/${collab.contractedDays} days; unlocked settlement invoice ${invoice.number}`,
        invoiceEvent: "INVOICE_UNLOCKED",
        transitionToCompleted: true,
        session
      });
    });

    unlockedInvoice = txResult.invoice;
    freshlyUnlocked = true;

    // Update creator reliability & completion stats
    const creator = await UserModel.findById(collab.creatorId);
    if (creator?.creatorProfile) {
      const nextScore = Math.min(100, creator.creatorProfile.reliabilityScore + 1);
      await UserModel.updateOne(
        { _id: creator._id },
        {
          $set: { "creatorProfile.reliabilityScore": nextScore },
          $inc: { "creatorProfile.stats.completed": 1 }
        }
      );
    }

    // Notify Creator & Brand Finance / Owner
    const org = await OrganizationModel.findById(collab.orgId).select("members name");
    const financeAndOwnerIds = (org?.members ?? [])
      .filter((m) => m.role === "OWNER" || m.role === "FINANCE_REVIEWER")
      .map((m) => m.userId);

    const createdNotifs = await NotificationModel.create([
      {
        userId: collab.creatorId,
        orgId: collab.orgId,
        type: "settle",
        title: `Payout Unlocked · ${unlockedInvoice.number}`,
        body: `All ${collab.contractedDays} days verified! Net ${formatINR(unlockedInvoice.netAmount)} ready for withdrawal.`,
        actionLabel: "Earnings",
        link: "/creator/earnings"
      },
      ...financeAndOwnerIds.map((uid) => ({
        userId: uid,
        orgId: collab.orgId,
        type: "settle" as const,
        title: `Escrow Unlocked · ${unlockedInvoice.number}`,
        body: `${campaign.title} completed verification (${formatINR(unlockedInvoice.totalAmount)} gross).`,
        actionLabel: "Open Wallet",
        link: "/brand/wallet"
      }))
    ]);

    for (const notif of createdNotifs) {
      publishRealtimeEvent({
        event: "notification.created",
        userIds: [notif.userId.toString()],
        orgIds: [collab.orgId.toString()],
        data: {
          id: notif._id.toString(),
          type: notif.type,
          title: notif.title,
          body: notif.body,
          link: notif.link
        }
      });
    }

    publishRealtimeEvent({
      event: "collaboration.updated",
      userIds: [collab.creatorId.toString()],
      orgIds: [collab.orgId.toString()],
      data: {
        collaborationId: collab._id.toString(),
        campaignId: collab.campaignId.toString(),
        fromStatus: "LIVE_MONITORING",
        toStatus: "COMPLETED"
      }
    });

    if (creator?.email) {
      await sendTransactionalEmail(
        {
          to: creator.email,
          subject: `[Verve] Payout Unlocked: ${unlockedInvoice.number}`,
          text: `Your ${campaign.title} live post passed all ${collab.contractedDays} verification checks. Net payout ${formatINR(unlockedInvoice.netAmount)} is unlocked.`,
          html: `<p>Your <strong>${campaign.title}</strong> live post cleared all ${collab.contractedDays} verification checks. Net payout <strong>${formatINR(unlockedInvoice.netAmount)}</strong> is now unlocked.</p>`
        },
        deps.env
      );
    }
  } else if (invoice.status === "VOID") {
    return { skipped: true, reason: "INVOICE_VOID", invoiceId: invoice._id.toString() };
  }

  // Independent retryable PDF generation & R2 upload
  let pdfKey = unlockedInvoice.pdfKey;
  if (!pdfKey) {
    try {
      const pdfResult = await generateAndAttachInvoicePdf({
        invoiceId: unlockedInvoice._id,
        r2: deps.r2
      });
      pdfKey = pdfResult.pdfKey;
    } catch (err) {
      logger.warn(
        { err, invoiceId: unlockedInvoice._id.toString(), freshlyUnlocked },
        "PDF generation/upload failed cleanly without rolling back unlocked escrow"
      );
      if (deps.throwOnPdfFailure) {
        throw err;
      }
    }
  }

  return {
    invoiceId: unlockedInvoice._id.toString(),
    pdfKey
  };
}

/** Returns short-lived signed R2 GET URL for authorized invoice PDFs (generating lazily if missing). */
export async function getInvoicePdfSignedUrl(params: {
  invoiceIdRaw: string;
  auth: AuthenticatedContext;
  r2: R2Service;
}): Promise<{ signedUrl: string; pdfKey: string }> {
  const invoice = await getAuthorizedInvoice(params.invoiceIdRaw, params.auth);
  if (invoice.status !== "UNLOCKED" && invoice.status !== "PAID") {
    throw new AppError(
      409,
      "PDF_NOT_AVAILABLE",
      `Invoice PDF is only available once UNLOCKED or PAID (current: ${invoice.status})`
    );
  }

  let pdfKey = invoice.pdfKey;
  if (!pdfKey) {
    const generated = await generateAndAttachInvoicePdf({
      invoiceId: invoice._id,
      r2: params.r2
    });
    pdfKey = generated.pdfKey;
  }

  const signedUrl = await params.r2.presignDownload({
    key: pdfKey,
    expiresInSec: 300
  });
  return { signedUrl, pdfKey };
}

/** Handles `POST /api/v1/creator/payouts/:invoiceId/withdraw` (`UNLOCKED -> PAID`). */
export async function withdrawCreatorInvoice(
  invoiceIdRaw: string,
  auth: AuthenticatedContext
) {
  if (auth.accountType !== "CREATOR") {
    throw new AppError(403, "FORBIDDEN", "Creator account access required");
  }

  const invoiceId = assertObjectId(invoiceIdRaw, "invoiceId");
  const existing = await InvoiceModel.findById(invoiceId);
  if (!existing) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
  }
  if (existing.creatorId.toString() !== auth.userId) {
    throw new AppError(403, "FORBIDDEN", "You may only withdraw your own unlocked invoices");
  }
  if (existing.status !== "UNLOCKED") {
    throw new AppError(
      409,
      "INVALID_INVOICE_STATE",
      `Cannot withdraw invoice from status ${existing.status}; invoice must be UNLOCKED`
    );
  }

  const creator = await UserModel.findById(auth.userId);
  const creatorDisplay = creator?.creatorProfile?.displayName ?? creator?.name ?? "Creator";

  const paidAt = new Date();
  const updated = await InvoiceModel.findOneAndUpdate(
    { _id: existing._id, status: "UNLOCKED" },
    {
      $set: { status: "PAID", paidAt },
      $push: {
        auditLog: {
          at: paidAt,
          event: "CREATOR_WITHDRAWAL",
          detail: `Creator initiated settlement withdrawal (${formatINR(existing.netAmount)} net)`
        }
      }
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(409, "INVALID_INVOICE_STATE", "Invoice was modified concurrently");
  }

  const { transaction } = await recordPayoutTransaction({
    orgId: updated.orgId,
    totalAmountPaise: updated.totalAmount,
    collaborationId: updated.collaborationId,
    invoiceId: updated._id,
    invoiceNumber: updated.number,
    creatorName: creatorDisplay
  });

  const payoutNotif = await NotificationModel.create({
    userId: updated.creatorId,
    orgId: updated.orgId,
    type: "payout",
    title: `Withdrawn · ${updated.number}`,
    body: `${formatINR(updated.netAmount)} settled to your payout account.`,
    actionLabel: "View Receipt",
    link: "/creator/earnings"
  });

  publishRealtimeEvent({
    event: "notification.created",
    userIds: [payoutNotif.userId.toString()],
    orgIds: [updated.orgId.toString()],
    data: {
      id: payoutNotif._id.toString(),
      type: payoutNotif.type,
      title: payoutNotif.title,
      body: payoutNotif.body,
      link: payoutNotif.link
    }
  });

  return {
    invoice: updated,
    transaction
  };
}

/** Handles Breach Refund (`refundEscrow` -> `VOID`) helper used by `verification.service.ts`. */
export async function executeBreachRefund(params: {
  collaboration: CollaborationDocument;
  invoice: InvoiceDocument;
  session: ClientSession | null;
}) {
  const now = new Date();
  let refundedDone = false;

  try {
    await refundEscrow({
      orgId: params.collaboration.orgId,
      lockPaise: params.collaboration.escrowLocked,
      collaborationId: params.collaboration._id,
      invoiceId: params.invoice._id,
      description: `Breach resolved via Escrow Refund (${params.invoice.number})`,
      session: params.session
    });
    refundedDone = true;

    const voidedInvoice = await InvoiceModel.findOneAndUpdate(
      { _id: params.invoice._id, status: "LOCKED" },
      {
        $set: { status: "VOID" },
        $push: {
          auditLog: {
            at: now,
            event: "BREACH_REFUNDED",
            detail: `Refunded ${params.collaboration.escrowLocked} paise to brand available wallet`
          }
        }
      },
      { new: true, session: params.session ?? undefined }
    );

    if (!voidedInvoice) {
      throw new AppError(409, "INVOICE_CONCURRENT_MODIFICATION", "Invoice is no longer LOCKED");
    }

    await CampaignModel.updateOne(
      { _id: params.collaboration.campaignId },
      { $inc: { budgetCommitted: -params.collaboration.escrowLocked } },
      params.session ? { session: params.session } : undefined
    );

    return voidedInvoice;
  } catch (err) {
    if (!params.session && refundedDone) {
      await OrganizationModel.updateOne(
        { _id: params.collaboration.orgId },
        {
          $inc: {
            walletBalance: -params.collaboration.escrowLocked,
            lockedBalance: params.collaboration.escrowLocked
          }
        }
      ).catch(() => undefined);
    }
    throw err;
  }
}
