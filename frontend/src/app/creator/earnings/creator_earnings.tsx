"use client";

import React, { useState } from "react";
import Link from "next/link";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import {
  INITIAL_CREATOR_DEALS,
  INITIAL_CREATOR_PAYOUTS,
  CreatorPayoutRecord,
  formatINR
} from "@/lib/creatorMockData";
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
  const [payouts, setPayouts] = useState<CreatorPayoutRecord[]>(INITIAL_CREATOR_PAYOUTS);
  const [receiptModal, setReceiptModal] = useState<CreatorPayoutRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const lockedTotal = payouts
    .filter((p) => p.state === "UPCOMING_LOCKED")
    .reduce((acc, p) => acc + p.netPaise, 0);
  const unlockedTotal = payouts
    .filter((p) => p.state === "UNLOCKED")
    .reduce((acc, p) => acc + p.netPaise, 0);
  const paidTotal = payouts
    .filter((p) => p.state === "PAID")
    .reduce((acc, p) => acc + p.netPaise, 0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const handleWithdrawUnlocked = () => {
    const unlocked = payouts.find((p) => p.state === "UNLOCKED");
    if (!unlocked) {
      showToast("All unlocked payouts have already been settled to UPI.");
      return;
    }
    setPayouts((prev) =>
      prev.map((p) =>
        p.state === "UNLOCKED"
          ? { ...p, state: "PAID", etaLabel: "Settled via UPI · Txn #UTIB482199" }
          : p
      )
    );
    showToast(`Settled ${formatINR(unlocked.netPaise)} net payout via UPI!`);
  };

  const handleDownloadPdfSummary = (pay: CreatorPayoutRecord) => {
    const receiptText = [
      `VERVE PROTOCOL - STATUTORY SEC 194J TDS RECEIPT`,
      `Invoice Number: ${pay.invoiceNumber}`,
      `Brand: ${pay.brandName}`,
      `Campaign: ${pay.campaignTitle}`,
      `Gross Fee: ${formatINR(pay.grossPaise)}`,
      `Less 10% TDS (Sec 194J): -${formatINR(pay.tdsPaise)}`,
      `Net Payout: ${formatINR(pay.netPaise)}`,
      `Status: ${pay.state}`,
      `Channel: ${pay.payoutChannel}`
    ].join("\n");

    const blob = new Blob([receiptText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pay.invoiceNumber}-TDS-Receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${pay.invoiceNumber} TDS summary.`);
  };

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1C1715] text-[#FAF6EE] border-2 border-[#EAA023] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-2 font-jetbrains text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Totals Banner + Quick Settle */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#E8F1EC] border border-[#173020]/30 font-jetbrains text-[11px] font-bold text-[#173020]">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>[SEC_194J · AUTOMATED ESCROW LEDGER]</span>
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
            onClick={handleWithdrawUnlocked}
            className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-5 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#0F2217] flex items-center gap-2 shrink-0"
          >
            <Banknote className="w-4 h-4 text-emerald-400" />
            <span>{unlockedTotal > 0 ? `Withdraw ${formatINR(unlockedTotal)} →` : "All Unlocked Settled ✓"}</span>
          </button>
        </div>

        {/* 3 Totals Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl p-4 shadow-retro-sm">
            <span className="font-jetbrains text-[10px] font-bold text-[#766E6A]">
              [ESCROW_LOCKED (NET)]
            </span>
            <p className="font-syne font-black text-2xl text-[#1C1715] tabular-nums mt-1">
              {formatINR(lockedTotal)}
            </p>
            <p className="text-[11px] font-sans text-[#766E6A]">Pending audit completion</p>
          </div>

          <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-xl p-4 shadow-retro-sm">
            <span className="font-jetbrains text-[10px] font-bold text-emerald-300">
              [UNLOCKED_READY]
            </span>
            <p className="font-syne font-black text-2xl tabular-nums mt-1">
              {formatINR(unlockedTotal)}
            </p>
            <p className="text-[11px] font-sans text-[#FAF6EE]/80">Available for instant UPI payout</p>
          </div>

          <div className="bg-[#FFF4DD] border-2 border-[#1C1715] rounded-xl p-4 shadow-retro-sm">
            <span className="font-jetbrains text-[10px] font-bold text-[#B8780E]">
              [PAID_TO_BANK/UPI]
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
          {INITIAL_CREATOR_DEALS.map((deal) => {
            const payRecord = payouts.find((p) => p.invoiceNumber === deal.invoiceNumber) || payouts[0];
            const activeStep = getCollabStep(deal.status);
            const cpcPct =
              deal.maxBonusPaise > 0
                ? Math.min(100, Math.round((deal.earnedBonusPaise / deal.maxBonusPaise) * 100))
                : 0;

            return (
              <div
                key={deal.id}
                className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[10px] mb-1">
                      <span className="px-2 py-0.5 rounded bg-[#1C1715] text-[#FAF6EE] font-bold">
                        {deal.brandName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#FAF6EE] border border-[#1C1715]/25 font-bold">
                        {deal.invoiceNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold border ${
                          payRecord.state === "PAID"
                            ? "bg-[#173020] text-[#FAF6EE] border-[#173020]"
                            : payRecord.state === "UNLOCKED"
                            ? "bg-[#E8F1EC] text-[#173020] border-[#173020]/30"
                            : "bg-[#FFF4DD] text-[#B8780E] border-[#EAA023]"
                        }`}
                      >
                        [{payRecord.state}]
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
                      className="px-3 py-2 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] font-spaceGrotesk font-bold text-xs text-[#1C1715] hover:bg-[#EFE8DA]"
                    >
                      Inspect Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdfSummary(payRecord)}
                      className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-3.5 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download TDS Receipt</span>
                    </button>
                  </div>
                </div>

                {/* Milestone Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EARNINGS_STEPS.map((label, idx) => {
                    const reached = idx <= activeStep;
                    return (
                      <div
                        key={label}
                        className={`px-3 py-2 rounded-xl border font-jetbrains text-[11px] flex items-center justify-between ${
                          reached
                            ? "bg-[#E8F1EC] border-[#173020] text-[#173020] font-bold"
                            : "bg-[#FAF6EE] border-[#1C1715]/20 text-[#766E6A]"
                        }`}
                      >
                        <span>{label}</span>
                        {reached && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                    );
                  })}
                </div>

                {/* Projected CPC Bonus + Net Payout Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/20 text-xs font-jetbrains">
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
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-[#173020] font-bold flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> CPC Bonus ({deal.uniqueClicks} clicks)
                          </span>
                          <span>{cpcPct}% of cap</span>
                        </div>
                        <div className="w-full h-2 bg-[#FFFDF9] rounded-full border border-[#1C1715]/40 overflow-hidden">
                          <div className="h-full bg-[#EAA023]" style={{ width: `${cpcPct}%` }} />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between h-full">
                        <span className="text-[#766E6A] text-[11px]">{payRecord.etaLabel}</span>
                        <Link
                          href={`/creator/collaborations/${deal.collabId}`}
                          className="text-[#881A20] font-bold hover:underline"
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
        <div className="fixed inset-0 z-50 bg-[#1C1715]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-xl max-w-md w-full space-y-4">
            <div className="flex items-start justify-between border-b-2 border-[#1C1715] pb-3">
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
                className="p-1.5 rounded-lg border border-[#1C1715]/20 hover:border-[#1C1715]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs font-jetbrains bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/15">
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Brand:</span>
                <span className="font-bold">{receiptModal.brandName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Gross Fee:</span>
                <span>{formatINR(receiptModal.grossPaise)}</span>
              </div>
              <div className="flex justify-between text-[#881A20]">
                <span>10% TDS Deducted:</span>
                <span>-{formatINR(receiptModal.tdsPaise)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#1C1715]/15 font-bold text-sm text-[#173020]">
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
                className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715]"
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
