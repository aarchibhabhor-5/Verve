"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import { apiGet, apiPost, ApiError, downloadInvoicePdf } from "@/lib/apiClient";
import { subscribeRealtime } from "@/lib/socketClient";
import {
  INITIAL_CREATOR_DEALS,
  INITIAL_CREATOR_PAYOUTS,
  CreatorDealRecord,
  CreatorPayoutRecord,
  formatINR
} from "@/lib/creatorMockData";
import { downloadTdsReceiptPdf } from "@/lib/tdsPdfGenerator";

interface BackendCreatorEarnings {
  totals: {
    escrowLockedNetPaise: number;
    unlockedReadyNetPaise: number;
    paidNetPaise: number;
    totalTdsDeductedPaise: number;
  };
  deals: Array<{
    collaborationId: string;
    campaignId: string;
    campaignTitle: string;
    brandName: string;
    compensationType: "FIXED" | "AFFILIATE_CPC";
    selectedPlatform: string;
    status: CreatorDealRecord["status"];
    milestoneLabel: string;
    daysVerified: number;
    contractedDays: number;
    verifiedClicks: number;
    cpcRatePaise: number;
    maxBonusPerCreatorPaise: number;
    projectedBonusPaise: number;
    baseAmountPaise: number;
    tdsAmountPaise: number;
    netAmountPaise: number;
    shortUrl: string | null;
    livePostUrl: string | null;
    invoiceNumber: string | null;
  }>;
  invoices: Array<{
    id: string;
    number: string;
    collaborationId: string;
    campaignTitle: string;
    brandName: string;
    totalAmount: number;
    tdsAmount: number;
    netAmount: number;
    status: "LOCKED" | "UNLOCKED" | "PAID" | "VOID";
    paidAt: string | null;
  }>;
}
import {
  Banknote,
  ShieldCheck,
  CheckCircle2,
  Download,
  FileCheck2,
  Sparkles,
  TrendingUp,
  X
} from "lucide-react";

const EARNINGS_STEPS = ["Escrow Locked", "Draft Approved", "Live Verified", "Payout Settled"];

function getCollabStep(status: string): number {
  if (status === "COMPLETED" || status === "RELEASED") return 3;
  if (status === "LIVE_MONITORING") return 2;
  if (status === "APPROVED_TO_POST") return 1;
  return 0;
}

export default function CreatorEarningsPage() {
  const [deals, setDeals] = useState<CreatorDealRecord[]>(INITIAL_CREATOR_DEALS);
  const [payouts, setPayouts] = useState<CreatorPayoutRecord[]>(INITIAL_CREATOR_PAYOUTS);
  const [backendTotals, setBackendTotals] = useState<BackendCreatorEarnings["totals"] | null>(null);
  const [receiptModal, setReceiptModal] = useState<CreatorPayoutRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadEarnings = useCallback(async () => {
    try {
      const res = await apiGet<BackendCreatorEarnings>("/api/v1/creator/earnings");
      setBackendTotals(res.totals);
      setDeals(
        res.deals.map((d) => ({
          id: d.collaborationId,
          collabId: d.collaborationId,
          campaignId: d.campaignId,
          brandName: d.brandName,
          campaignTitle: d.campaignTitle,
          deliverableSummary: `${d.selectedPlatform} · ${d.milestoneLabel}`,
          status: d.status,
          compensationType: d.compensationType === "AFFILIATE_CPC" ? "AFFILIATE_CPC" : "FIXED",
          basePayoutPaise: d.baseAmountPaise,
          cpcRatePaise: d.cpcRatePaise,
          earnedBonusPaise: d.projectedBonusPaise,
          maxBonusPaise: d.maxBonusPerCreatorPaise,
          uniqueClicks: d.verifiedClicks,
          requiredLiveDays: d.contractedDays,
          verifiedDaysCount: d.daysVerified,
          nextAuditIn: d.milestoneLabel,
          draftVersionCount: 1,
          revisionPins: [],
          trackingShortUrl: d.shortUrl ?? undefined,
          livePostUrl: d.livePostUrl ?? undefined,
          invoiceNumber: d.invoiceNumber ?? undefined,
          tdsAmountPaise: d.tdsAmountPaise,
          netPayoutPaise: d.netAmountPaise
        }))
      );
      setPayouts(
        res.invoices
          .filter((inv) => inv.status !== "VOID")
          .map((inv) => ({
            id: inv.id,
            invoiceNumber: inv.number,
            campaignTitle: inv.campaignTitle,
            brandName: inv.brandName,
            grossPaise: inv.totalAmount,
            tdsPaise: inv.tdsAmount,
            netPaise: inv.netAmount,
            state:
              inv.status === "PAID"
                ? "PAID"
                : inv.status === "UNLOCKED"
                ? "UNLOCKED"
                : "UPCOMING_LOCKED",
            etaLabel:
              inv.status === "PAID"
                ? "Settled via UPI"
                : inv.status === "UNLOCKED"
                ? "Ready for instant payout"
                : "Escrow locked until verification",
            payoutChannel: "Verified UPI"
          }))
      );
    } catch {
      // Fallback when unauthenticated preview
    }
  }, []);

  useEffect(() => {
    void loadEarnings();
    const unsub = subscribeRealtime((eventName) => {
      if (
        eventName === "collaboration.updated" ||
        eventName === "verification.checked" ||
        eventName === "notification.created"
      ) {
        void loadEarnings();
      }
    });
    return unsub;
  }, [loadEarnings]);

  const lockedTotal =
    backendTotals?.escrowLockedNetPaise ??
    payouts
      .filter((p) => p.state === "UPCOMING_LOCKED")
      .reduce((acc, p) => acc + p.netPaise, 0);
  const unlockedTotal =
    backendTotals?.unlockedReadyNetPaise ??
    payouts
      .filter((p) => p.state === "UNLOCKED")
      .reduce((acc, p) => acc + p.netPaise, 0);
  const paidTotal =
    backendTotals?.paidNetPaise ??
    payouts
      .filter((p) => p.state === "PAID")
      .reduce((acc, p) => acc + p.netPaise, 0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const handleWithdrawUnlocked = async () => {
    const unlockedList = payouts.filter((p) => p.state === "UNLOCKED");
    if (unlockedList.length === 0) {
      showToast("All unlocked payouts have already been settled to UPI.");
      return;
    }

    const first = unlockedList[0]!;
    if (/^[a-f0-9]{24}$/i.test(first.id)) {
      setWithdrawing(true);
      try {
        for (const item of unlockedList) {
          await apiPost(`/api/v1/creator/payouts/${encodeURIComponent(item.id)}/withdraw`);
        }
        await loadEarnings();
        showToast(`Settled ${formatINR(unlockedTotal)} net payout via UPI!`);
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Withdrawal failed.");
      } finally {
        setWithdrawing(false);
      }
      return;
    }

    setPayouts((prev) =>
      prev.map((p) =>
        p.state === "UNLOCKED"
          ? { ...p, state: "PAID", etaLabel: "Settled via UPI · Txn #UTIB482199" }
          : p
      )
    );
    showToast(`Settled ${formatINR(first.netPaise)} net payout via UPI!`);
  };

  const handleDownloadPdfSummary = async (pay: CreatorPayoutRecord) => {
    if (/^[a-f0-9]{24}$/i.test(pay.id)) {
      try {
        await downloadInvoicePdf(pay.id, `TDS-Receipt-${pay.invoiceNumber}.pdf`);
        showToast(`Downloaded TDS-Receipt-${pay.invoiceNumber}.pdf`);
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "PDF unlocks after verification.");
        return;
      }
    }
    const filename = downloadTdsReceiptPdf(pay);
    showToast(`Downloaded ${filename}`);
  };

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 clay-btn-plum text-white px-5 py-3.5 rounded-full flex items-center gap-2 font-jetbrains text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Totals Banner + Quick Settle */}
      <div className="clay-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full clay-pill bg-[#E8F1EC] font-jetbrains text-[11px] font-bold text-[#173020]">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>SEC 194J · AUTOMATED ESCROW LEDGER</span>
            </div>
            <h2 className="font-bricolage font-extrabold text-2xl sm:text-[30px] text-[#1C1715] tracking-tight">
              Creator Earnings &amp; Tax Deductions
            </h2>
            <p className="text-xs sm:text-sm font-sans text-[#453E3B] max-w-2xl">
              Track locked reserves, projected CPC bonuses, and download 10% TDS certificates per campaign.
            </p>
          </div>

          <button
            type="button"
            disabled={withdrawing}
            onClick={() => void handleWithdrawUnlocked()}
            className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-5 py-3 flex items-center gap-2 shrink-0 disabled:opacity-60"
          >
            <Banknote className="w-4 h-4 text-[#6EE7B7]" />
            <span>
              {withdrawing
                ? "Settling..."
                : unlockedTotal > 0
                ? `Withdraw ${formatINR(unlockedTotal)} →`
                : "All Unlocked Settled ✓"}
            </span>
          </button>
        </div>

        {/* 3 Totals Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="clay-well p-4">
            <span className="font-jetbrains text-[10px] font-bold text-[#766E6A]">
              ESCROW LOCKED (NET)
            </span>
            <p className="font-syne font-black text-2xl text-[#1C1715] tabular-nums mt-1">
              {formatINR(lockedTotal)}
            </p>
            <p className="text-[11px] font-sans text-[#766E6A]">Pending audit completion</p>
          </div>

          <div className="clay-card-mint text-white p-4">
            <span className="font-jetbrains text-[10px] font-bold text-[#D1FAE5]">
              UNLOCKED READY
            </span>
            <p className="font-syne font-black text-2xl tabular-nums mt-1">
              {formatINR(unlockedTotal)}
            </p>
            <p className="text-[11px] font-sans text-white/90">Available for instant UPI payout</p>
          </div>

          <div className="clay-card-sunny text-[#1C1715] p-4">
            <span className="font-jetbrains text-[10px] font-bold text-[#7A4900]">
              PAID TO BANK / UPI
            </span>
            <p className="font-syne font-black text-2xl text-[#1C1715] tabular-nums mt-1">
              {formatINR(paidTotal)}
            </p>
            <p className="text-[11px] font-sans text-[#453E3B]">Credited post 10% TDS</p>
          </div>
        </div>
      </div>

      {/* Per-Collaboration Milestones & Projected Click Bonus */}
      <div className="space-y-4">
        <CreatorSectionHeading title="Deal Milestones & Projected Bonus" />

        <div className="space-y-4">
          {deals.map((deal) => {
            const payRecord = payouts.find((p) => p.invoiceNumber === deal.invoiceNumber) || payouts[0];
            if (!payRecord) return null;
            const activeStep = getCollabStep(deal.status);
            const cpcPct =
              deal.maxBonusPaise > 0
                ? Math.min(100, Math.round((deal.earnedBonusPaise / deal.maxBonusPaise) * 100))
                : 0;

            return (
              <div
                key={deal.id}
                className="clay-card p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[10px] mb-1">
                      <span className="px-2.5 py-0.5 rounded-full clay-btn-plum font-bold">
                        {deal.brandName}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full clay-pill bg-[#EFE8DA] font-bold text-[#1C1715]">
                        {deal.invoiceNumber}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full clay-pill font-bold ${
                          payRecord.state === "PAID"
                            ? "clay-btn-mint text-white"
                            : payRecord.state === "UNLOCKED"
                            ? "bg-[#E8F1EC] text-[#173020]"
                            : "bg-[#FFF4DD] text-[#7A4900]"
                        }`}
                      >
                        {payRecord.state.replace(/_/g, " ")}
                      </span>
                    </div>
                    <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                      {deal.campaignTitle}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setReceiptModal(payRecord)}
                      className="clay-btn clay-btn-white px-4 py-2 font-spaceGrotesk font-bold text-xs text-[#1C1715]"
                    >
                      Inspect Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdfSummary(payRecord)}
                      className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-4 py-2 flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download TDS Receipt</span>
                    </button>
                  </div>
                </div>

                {/* Milestone Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {EARNINGS_STEPS.map((label, idx) => {
                    const reached = idx <= activeStep;
                    return (
                      <div
                        key={label}
                        className={`px-3.5 py-2.5 rounded-[16px] font-jetbrains text-[11px] flex items-center justify-between ${
                          reached
                            ? "clay-pill bg-[#E8F1EC] text-[#173020] font-bold"
                            : "clay-well text-[#766E6A]"
                        }`}
                      >
                        <span>{label}</span>
                        {reached && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                    );
                  })}
                </div>

                {/* Projected CPC Bonus + Net Payout Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 clay-well p-4 text-xs font-jetbrains">
                  <div>
                    <span className="text-[10px] text-[#766E6A]">GROSS + 10% TDS</span>
                    <p className="font-bold text-[#1C1715]">
                      {formatINR(payRecord.grossPaise)} (-{formatINR(payRecord.tdsPaise)} TDS)
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#766E6A]">NET PAYOUT</span>
                    <p className="font-syne font-black text-base text-[#173020] tabular-nums">
                      {formatINR(payRecord.netPaise)}
                    </p>
                  </div>
                  <div>
                    {deal.cpcRatePaise > 0 ? (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-[#173020] font-bold flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> CPC Bonus ({deal.uniqueClicks} clicks)
                          </span>
                          <span>{cpcPct}% of cap</span>
                        </div>
                        <div className="w-full h-3 clay-progress-track overflow-hidden p-0.5">
                          <div className="h-full clay-progress-fill-sunny" style={{ width: `${cpcPct}%` }} />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 h-full">
                        <span className="text-[#766E6A] text-[11px]">{payRecord.etaLabel}</span>
                        <Link
                          href={`/creator/collaborations/${deal.collabId}`}
                          className="text-[#881A20] font-bold hover:underline whitespace-nowrap shrink-0"
                        >
                          Studio →
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Receipt Preview Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-[#1C1715]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="clay-card p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between border-b border-[#E2D8C7] pb-3">
              <div>
                <span className="text-[10px] font-jetbrains font-bold text-[#173020]">
                  SEC 194J · STATUTORY TDS RECEIPT
                </span>
                <h4 className="font-bricolage font-extrabold text-2xl text-[#1C1715]">
                  {receiptModal.invoiceNumber}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                aria-label="Close modal"
                className="clay-btn clay-btn-white p-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs font-jetbrains clay-well p-4">
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Brand:</span>
                <span className="font-bold text-[#1C1715]">{receiptModal.brandName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Gross Fee:</span>
                <span>{formatINR(receiptModal.grossPaise)}</span>
              </div>
              <div className="flex justify-between text-[#881A20]">
                <span>10% TDS Deducted:</span>
                <span>-{formatINR(receiptModal.tdsPaise)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E2D8C7] font-bold text-sm text-[#173020]">
                <span>Net Payable:</span>
                <span>{formatINR(receiptModal.netPaise)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-jetbrains text-[#766E6A]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#173020]" />
                {receiptModal.payoutChannel}
              </span>
              <button
                type="button"
                onClick={() => handleDownloadPdfSummary(receiptModal)}
                className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-5 py-2.5"
              >
                Download Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
