import crypto from "crypto";
import type { ClientSession, FilterQuery, Types } from "mongoose";
import type { WalletTxType } from "@verve/shared";
import { runWithOptionalTransaction } from "../../db/transactions";
import { AppError } from "../../middleware/errorHandler";
import {
  OrganizationModel,
  WalletTransactionModel,
  type OrganizationDocument,
  type WalletTransactionDocument
} from "../../models";

export interface WalletSummary {
  orgId: string;
  orgName: string;
  walletBalancePaise: number;
  lockedBalancePaise: number;
  availableBalancePaise: number;
  totalReservePaise: number;
}

export function formatWalletSummary(org: OrganizationDocument): WalletSummary {
  return {
    orgId: org._id.toString(),
    orgName: org.name,
    walletBalancePaise: org.walletBalance,
    lockedBalancePaise: org.lockedBalance,
    availableBalancePaise: org.walletBalance,
    totalReservePaise: org.walletBalance + org.lockedBalance
  };
}

function assertNonNegativeInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new AppError(400, "INVALID_AMOUNT", `${fieldName} must be non-negative integer paise`);
  }
}

function assertPositiveInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError(400, "INVALID_AMOUNT", `${fieldName} must be positive integer paise`);
  }
}

interface AtomicWalletMutationParams {
  orgId: Types.ObjectId;
  guardFilter?: FilterQuery<OrganizationDocument>;
  insufficientBalanceMessage?: string;
  walletDelta: number;
  lockedDelta: number;
  txType: WalletTxType;
  txAmount: number;
  collaborationId?: Types.ObjectId | null;
  invoiceId?: Types.ObjectId | null;
  description: string;
  reference: string;
  session?: ClientSession | null;
}

/**
 * Shared atomic balance updater + immutable ledger writer.
 * Uses an active Mongo transaction when provided/supported, or guarded conditional `$inc` + compensating rollback.
 */
async function executeAtomicWalletMutation(params: AtomicWalletMutationParams): Promise<{
  organization: OrganizationDocument;
  transaction: WalletTransactionDocument;
}> {
  const work = async (session: ClientSession | null) => {
    const filter: FilterQuery<OrganizationDocument> = {
      _id: params.orgId,
      ...(params.guardFilter ?? {})
    };

    const hasBalanceChange = params.walletDelta !== 0 || params.lockedDelta !== 0;

    const updatedOrg = hasBalanceChange
      ? await OrganizationModel.findOneAndUpdate(
          filter,
          {
            $inc: {
              walletBalance: params.walletDelta,
              lockedBalance: params.lockedDelta
            }
          },
          { new: true, runValidators: true, session: session ?? undefined }
        )
      : await OrganizationModel.findById(params.orgId).session(session ?? null);

    if (!updatedOrg) {
      const exists = await OrganizationModel.exists({ _id: params.orgId }).session(session ?? null);
      if (!exists) {
        throw new AppError(404, "ORG_NOT_FOUND", "Organization not found");
      }
      throw new AppError(
        400,
        "INSUFFICIENT_FUNDS",
        params.insufficientBalanceMessage ?? "Insufficient balance for this escrow operation"
      );
    }

    if (updatedOrg.walletBalance < 0 || updatedOrg.lockedBalance < 0) {
      throw new AppError(409, "NEGATIVE_BALANCE_GUARD", "Wallet balances cannot become negative");
    }

    try {
      const [transaction] = await WalletTransactionModel.create(
        [
          {
            orgId: params.orgId,
            type: params.txType,
            amount: params.txAmount,
            balanceAfter: updatedOrg.walletBalance,
            collaborationId: params.collaborationId ?? null,
            invoiceId: params.invoiceId ?? null,
            description: params.description,
            reference: params.reference,
            createdAt: new Date()
          }
        ],
        session ? { session } : undefined
      );

      if (!transaction) {
        throw new Error("Failed to persist WalletTransaction ledger record");
      }

      return { organization: updatedOrg, transaction };
    } catch (err) {
      // On standalone MongoDB (no active session), roll back the balance mutation explicitly
      if (!session && hasBalanceChange) {
        await OrganizationModel.updateOne(
          { _id: params.orgId },
          {
            $inc: {
              walletBalance: -params.walletDelta,
              lockedBalance: -params.lockedDelta
            }
          }
        ).catch(() => undefined);
      }
      throw err;
    }
  };

  if (params.session !== undefined) {
    return work(params.session);
  }
  return runWithOptionalTransaction(work);
}

export async function depositFunds(params: {
  orgId: Types.ObjectId;
  amountPaise: number;
  description?: string;
  reference?: string;
}) {
  assertPositiveInt(params.amountPaise, "amountPaise");
  const ref = params.reference ?? `DEP-${crypto.randomInt(1000, 9999)}`;

  return executeAtomicWalletMutation({
    orgId: params.orgId,
    walletDelta: params.amountPaise,
    lockedDelta: 0,
    txType: "DEPOSIT",
    txAmount: params.amountPaise,
    description: params.description ?? "Simulated Escrow Reserve Deposit",
    reference: ref
  });
}

export async function lockEscrow(params: {
  orgId: Types.ObjectId;
  lockPaise: number;
  collaborationId: Types.ObjectId;
  invoiceId?: Types.ObjectId | null;
  description?: string;
  reference?: string;
  session?: ClientSession | null;
}) {
  assertNonNegativeInt(params.lockPaise, "lockPaise");
  const ref = params.reference ?? `LOCK-${params.collaborationId.toString().slice(-6).toUpperCase()}`;

  return executeAtomicWalletMutation({
    orgId: params.orgId,
    guardFilter: { walletBalance: { $gte: params.lockPaise } },
    insufficientBalanceMessage: `Insufficient available wallet balance to lock ${params.lockPaise} paise`,
    walletDelta: -params.lockPaise,
    lockedDelta: params.lockPaise,
    txType: "ESCROW_LOCK",
    txAmount: -params.lockPaise,
    collaborationId: params.collaborationId,
    invoiceId: params.invoiceId ?? null,
    description: params.description ?? "Escrow locked upon creator acceptance",
    reference: ref,
    session: params.session
  });
}

export async function releaseSettlementEscrow(params: {
  orgId: Types.ObjectId;
  lockPaise: number;
  totalPayablePaise: number;
  collaborationId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  description?: string;
  reference?: string;
  session?: ClientSession | null;
}) {
  assertNonNegativeInt(params.lockPaise, "lockPaise");
  assertNonNegativeInt(params.totalPayablePaise, "totalPayablePaise");

  if (params.totalPayablePaise > params.lockPaise) {
    throw new AppError(
      400,
      "INVALID_SETTLEMENT_TOTAL",
      "totalPayablePaise cannot exceed locked escrow amount"
    );
  }

  const excessReturnPaise = params.lockPaise - params.totalPayablePaise;
  const ref = params.reference ?? `REL-${params.collaborationId.toString().slice(-6).toUpperCase()}`;

  return executeAtomicWalletMutation({
    orgId: params.orgId,
    guardFilter: { lockedBalance: { $gte: params.lockPaise } },
    insufficientBalanceMessage: `Locked escrow balance is lower than ${params.lockPaise} paise`,
    walletDelta: excessReturnPaise,
    lockedDelta: -params.lockPaise,
    txType: "ESCROW_RELEASE",
    txAmount: excessReturnPaise,
    collaborationId: params.collaborationId,
    invoiceId: params.invoiceId,
    description:
      params.description ??
      `Escrow released for settlement (${params.totalPayablePaise} paise unlocked; ${excessReturnPaise} paise returned)`,
    reference: ref,
    session: params.session
  });
}

export async function refundEscrow(params: {
  orgId: Types.ObjectId;
  lockPaise: number;
  collaborationId: Types.ObjectId;
  invoiceId?: Types.ObjectId | null;
  description?: string;
  reference?: string;
  session?: ClientSession | null;
}) {
  assertNonNegativeInt(params.lockPaise, "lockPaise");
  const ref = params.reference ?? `REF-${params.collaborationId.toString().slice(-6).toUpperCase()}`;

  return executeAtomicWalletMutation({
    orgId: params.orgId,
    guardFilter: { lockedBalance: { $gte: params.lockPaise } },
    insufficientBalanceMessage: `Locked escrow balance is lower than ${params.lockPaise} paise`,
    walletDelta: params.lockPaise,
    lockedDelta: -params.lockPaise,
    txType: "REFUND",
    txAmount: params.lockPaise,
    collaborationId: params.collaborationId,
    invoiceId: params.invoiceId ?? null,
    description: params.description ?? "Escrow refunded to available wallet",
    reference: ref,
    session: params.session
  });
}

export async function recordPayoutTransaction(params: {
  orgId: Types.ObjectId;
  totalAmountPaise: number;
  collaborationId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  invoiceNumber: string;
  creatorName?: string;
}) {
  assertNonNegativeInt(params.totalAmountPaise, "totalAmountPaise");

  return executeAtomicWalletMutation({
    orgId: params.orgId,
    walletDelta: 0,
    lockedDelta: 0,
    txType: "PAYOUT",
    txAmount: -params.totalAmountPaise,
    collaborationId: params.collaborationId,
    invoiceId: params.invoiceId,
    description: `Invoice ${params.invoiceNumber} marked PAID${
      params.creatorName ? ` to ${params.creatorName}` : ""
    }`,
    reference: `PAY-${params.invoiceNumber}`
  });
}

export async function listWalletTransactions(params: {
  orgId: Types.ObjectId;
  page: number;
  limit: number;
  type?: WalletTxType;
}) {
  const query: FilterQuery<WalletTransactionDocument> = {
    orgId: params.orgId,
    ...(params.type ? { type: params.type } : {})
  };

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    WalletTransactionModel.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(params.limit),
    WalletTransactionModel.countDocuments(query)
  ]);

  return {
    items,
    page: params.page,
    limit: params.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.limit))
  };
}
