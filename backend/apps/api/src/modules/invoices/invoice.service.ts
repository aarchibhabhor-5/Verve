import type { FilterQuery, Types } from "mongoose";
import type { InvoiceStatus } from "@verve/shared";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  type InvoiceDocument
} from "../../models";
import { assertObjectId } from "../../utils/http";
import { recordPayoutTransaction } from "../wallet/wallet.service";

export async function listOrgInvoices(params: {
  orgId: Types.ObjectId;
  status?: InvoiceStatus;
  page: number;
  limit: number;
}) {
  const query: FilterQuery<InvoiceDocument> = {
    orgId: params.orgId,
    ...(params.status ? { status: params.status } : {})
  };

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    InvoiceModel.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(params.limit)
      .populate("creatorId", "name email creatorProfile.displayName")
      .populate("collaborationId", "campaignId trackingSlug breach status"),
    InvoiceModel.countDocuments(query)
  ]);

  return {
    items,
    page: params.page,
    limit: params.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.limit))
  };
}

export async function getAuthorizedInvoice(
  invoiceIdRaw: string,
  auth: AuthenticatedContext
): Promise<InvoiceDocument> {
  const invoiceId = assertObjectId(invoiceIdRaw, "invoiceId");
  const invoice = await InvoiceModel.findById(invoiceId)
    .populate("creatorId", "name email creatorProfile.displayName")
    .populate("collaborationId", "campaignId trackingSlug breach status");

  if (!invoice) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
  }

  const creatorIdStr =
    typeof invoice.creatorId === "object" && invoice.creatorId !== null && "_id" in invoice.creatorId
      ? String((invoice.creatorId as { _id: Types.ObjectId })._id)
      : String(invoice.creatorId);

  if (auth.accountType === "CREATOR") {
    if (creatorIdStr !== auth.userId) {
      throw new AppError(403, "FORBIDDEN", "Creators may only inspect their own invoices");
    }
    return invoice;
  }

  const org = await OrganizationModel.findById(invoice.orgId);
  const member = org?.members.find((m) => m.userId.toString() === auth.userId);
  if (!member || (member.role !== "OWNER" && member.role !== "FINANCE_REVIEWER")) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only Owner or Finance Reviewer of this organization may access invoices"
    );
  }

  return invoice;
}

export async function markInvoicePaid(invoiceIdRaw: string, callerAuth: AuthenticatedContext) {
  if (callerAuth.accountType !== "BRAND") {
    throw new AppError(403, "FORBIDDEN", "Brand Owner or Finance Reviewer access required");
  }

  const invoiceId = assertObjectId(invoiceIdRaw, "invoiceId");
  const existing = await InvoiceModel.findById(invoiceId);
  if (!existing) {
    throw new AppError(404, "INVOICE_NOT_FOUND", "Invoice not found");
  }

  const org = await OrganizationModel.findById(existing.orgId);
  const member = org?.members.find((m) => m.userId.toString() === callerAuth.userId);
  if (!member || (member.role !== "OWNER" && member.role !== "FINANCE_REVIEWER")) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only Owner or Finance Reviewer can mark invoices PAID"
    );
  }

  if (existing.status !== "UNLOCKED") {
    throw new AppError(
      409,
      "INVALID_INVOICE_STATE",
      `Cannot mark invoice PAID from status ${existing.status}; invoice must be UNLOCKED`
    );
  }

  const paidAt = new Date();
  const updated = await InvoiceModel.findOneAndUpdate(
    { _id: existing._id, status: "UNLOCKED" },
    {
      $set: { status: "PAID", paidAt },
      $push: {
        auditLog: {
          at: paidAt,
          event: "INVOICE_PAID",
          detail: `Marked PAID by ${member.role} (${callerAuth.userId})`
        }
      }
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(
      409,
      "INVALID_INVOICE_STATE",
      "Invoice status changed concurrently and is no longer UNLOCKED"
    );
  }

  const creator = await UserModel.findById(updated.creatorId).select("name creatorProfile.displayName");
  const creatorName = creator?.creatorProfile?.displayName ?? creator?.name;

  const { transaction } = await recordPayoutTransaction({
    orgId: updated.orgId,
    totalAmountPaise: updated.totalAmount,
    collaborationId: updated.collaborationId,
    invoiceId: updated._id,
    invoiceNumber: updated.number,
    creatorName
  });

  await NotificationModel.create({
    userId: updated.creatorId,
    orgId: updated.orgId,
    type: "payout",
    title: `Paid ${updated.number}`,
    body: `Net payout settled (${updated.netAmount} paise post-TDS).`,
    actionLabel: "Earnings",
    link: "/creator/earnings"
  });

  return {
    invoice: updated,
    transaction
  };
}
