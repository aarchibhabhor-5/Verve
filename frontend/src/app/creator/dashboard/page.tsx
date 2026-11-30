"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Zap,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Upload,
  Video,
  Banknote,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  FileCheck2,
  Calendar,
  MessageSquare
} from "lucide-react";

interface DealItem {
  id: string;
  brand: string;
  campaign: string;
  compensation: string;
  escrowLocked: string;
  statusBadge: string;
  statusType: "VERIFYING" | "REVISION_REQ" | "SETTLED" | "IN_REVIEW";
  milestoneTitle: string;
  milestoneDetail: string;
  progressPercent: number;
  liveNudge?: string;
  deliverable: string;
}

const CREATOR_DEALS: DealItem[] = [
  {
    id: "deal-1",
    brand: "SkinCare Co.",
    campaign: "Glow Hydration Serum",
    compensation: "₹15,000 + ₹2.50 CPC",
    escrowLocked: "₹75,000 Locked in Vault",
    statusBadge: "[DAY 2/3 · AUDIT PASS]",
    statusType: "VERIFYING",
    milestoneTitle: "Verification Countdown: 24h Remaining",
    milestoneDetail: "BullMQ worker confirmed YouTube Shorts link public & tags intact. Payout releases automatically after Day 3.",
    progressPercent: 66,
    liveNudge: "⚡ [VERIFIED_48H]",
    deliverable: "1x YouTube Shorts (@00:45) + Tracking Link in Description"
  },
  {
    id: "deal-2",
    brand: "Tranca Streetwear",
    campaign: "Heavyweight Boxy Hoodie",
    compensation: "₹20,000 Flat Base Fee",
    escrowLocked: "₹1,20,000 Locked in Vault",
    statusBadge: "[REVISION_REQUESTED]",
    statusType: "REVISION_REQ",
    milestoneTitle: "Brand Left 2 Video Timeline Markers",
    milestoneDetail: "Pin @00:14.02: 'Make logo visible'. Pin @00:26.15: 'Fix promotional disclaimer'.",
    progressPercent: 40,
    liveNudge: "⚡ [48H_NUDGE: 18h left]",
    deliverable: "1x Instagram Reel / YouTube Short (9:16 Vertical)"
  },
  {
    id: "deal-3",
    brand: "HyperVolt Energy",
    campaign: "Protein Energy Crunch Bar",
    compensation: "₹60,000 Total Payout",
    escrowLocked: "₹60,000 Vault Settled",
    statusBadge: "[SETTLED & RELEASED]",
    statusType: "SETTLED",
    milestoneTitle: "3-Day Verification Completed 100%",
    milestoneDetail: "Statutory 10% TDS (₹6,000) deducted under Sec 194J. Net ₹54,000 dispatched to UPI.",
    progressPercent: 100,
    liveNudge: "[PAYOUT_READY]",
    deliverable: "1x Instagram Reel with Verified Attribution Link"
  }
];

export default function CreatorDashboardPage() {
  const [deals, setDeals] = useState<DealItem[]>(CREATOR_DEALS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1C1715] text-[#FAF6EE] border-2 border-[#EAA023] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-jetbrains text-xs animate-bounce">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================
          PAYOUT CELEBRATION BANNER (Syne + JetBrains Mono)
          ======================================================== */}
      <div className="relative bg-gradient-to-r from-[#FFF4DD] via-[#FAF6EE] to-[#FFF4DD] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg overflow-hidden">
        {/* Playful Decorative Stamp */}
        <div className="absolute right-4 -top-6 rotate-12 select-none pointer-events-none opacity-20 text-[10vw] font-syne font-black text-[#EAA023]">
          PAID!
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-[#EAA023] text-[#1C1715] border-2 border-[#1C1715] rounded-full px-3 py-0.5 text-xs font-jetbrains font-bold shadow-retro-sm">
              <Zap className="w-3.5 h-3.5 fill-[#1C1715]" />
              <span>⚡ [PAYOUT_UNLOCKED]</span>
            </div>

            <h2 className="font-syne font-black text-3xl sm:text-5xl text-[#1C1715] tracking-tight leading-tight">
              ₹54,000 Payout Unlocked! 🎉
            </h2>

            <p className="text-sm text-[#453E3B] font-sans max-w-xl leading-relaxed">
              HyperVolt campaign completed 3/3 daily audits. The escrow vault released your net payout with statutory 10% TDS certificate generated.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch gap-3 w-full md:w-auto">
            <button
              onClick={() => showToast("Dispatched transfer to linked UPI ID: aarchi@okhdfcbank")}
              className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-5 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#0F2217] transition-all flex items-center justify-center gap-2"
            >
              <Banknote className="w-4 h-4 text-emerald-400" />
              <span>Withdraw to UPI →</span>
            </button>
            <button
              onClick={() => showToast("Downloading Section 194J TDS Form 16A PDF...")}
              className="retro-btn bg-[#FFFDF9] text-[#1C1715] font-spaceGrotesk font-bold text-xs px-4 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#FAF6EE] transition-all flex items-center justify-center gap-2"
            >
              <FileCheck2 className="w-4 h-4 text-[#881A20]" />
              <span>TDS Receipt (PDF)</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          CREATOR QUICK METRIC CARDS
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Metric 1 */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
          <div className="flex items-center justify-between text-xs font-jetbrains text-[#766E6A] mb-2">
            <span>[ESCROW_GUARANTEED]</span>
            <ShieldCheck className="w-4 h-4 text-[#173020]" />
          </div>
          <div className="font-syne font-black text-3xl sm:text-4xl text-[#1C1715] mb-1">
            ₹95,000
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            Locked in Escrow for Your Active Deals
          </p>
        </div>

        {/* Metric 2 */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
          <div className="flex items-center justify-between text-xs font-jetbrains text-[#766E6A] mb-2">
            <span>[REVISIONS_PENDING]</span>
            <Video className="w-4 h-4 text-[#881A20]" />
          </div>
          <div className="font-syne font-black text-3xl sm:text-4xl text-[#881A20] mb-1">
            1 ACTION
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            Tranca Hoodie Video Draft v2
          </p>
        </div>

        {/* Metric 3 */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
          <div className="flex items-center justify-between text-xs font-jetbrains text-[#766E6A] mb-2">
            <span>[COMPLIANCE_STATUS]</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-syne font-black text-3xl sm:text-4xl text-emerald-700 mb-1">
            DAY 2 OF 3
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            Glow Hydration YouTube Short Live
          </p>
        </div>

        {/* Metric 4 */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
          <div className="flex items-center justify-between text-xs font-jetbrains text-[#766E6A] mb-2">
            <span>[ATTRIBUTION_CLICKS]</span>
            <TrendingUp className="w-4 h-4 text-[#EAA023]" />
          </div>
          <div className="font-syne font-black text-3xl sm:text-4xl text-[#1C1715] mb-1">
            4,892
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            Verified Unique Clicks Generated
          </p>
        </div>
      </div>

      {/* ========================================================
          ACTIVE DEALS & MILESTONES (Space Grotesk + JetBrains Mono)
          ======================================================== */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-[#1C1715]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-jetbrains text-[#881A20] font-bold mb-1">
              <span>✦</span>
              <span>[ACTIVE_CAMPAIGN_CONTRACTS]</span>
            </div>
            <h3 className="font-syne font-bold text-2xl sm:text-3xl text-[#1C1715]">
              Active Deals &amp; Milestone Trackers
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-jetbrains text-[#766E6A]">3 Contracts Active</span>
          </div>
        </div>

        {/* Deal Cards */}
        <div className="space-y-4">
          {deals.map((deal) => (
            <div
              key={deal.id}
              className={`p-5 rounded-retro-lg border-2 border-[#1C1715] shadow-retro transition-all hover:border-[#EAA023] space-y-4 ${
                deal.statusType === "REVISION_REQ"
                  ? "bg-[#FFF9F9]"
                  : deal.statusType === "SETTLED"
                    ? "bg-[#F3F9F5]"
                    : "bg-[#FFFDF9]"
              }`}
            >
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="text-xs font-jetbrains font-bold bg-[#1C1715] text-[#FAF6EE] px-2 py-0.5 rounded">
                      {deal.brand}
                    </span>
                    <span className={`text-xs font-jetbrains font-bold px-2 py-0.5 rounded-full border ${
                      deal.statusType === "REVISION_REQ"
                        ? "bg-rose-100 text-rose-800 border-rose-300"
                        : deal.statusType === "SETTLED"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                          : "bg-[#FFF4DD] text-[#881A20] border-[#EAA023]"
                    }`}>
                      {deal.statusBadge}
                    </span>
                    {deal.liveNudge && (
                      <span className="text-xs font-jetbrains font-bold bg-[#881A20] text-[#FAF6EE] px-2 py-0.5 rounded-full animate-pulse">
                        {deal.liveNudge}
                      </span>
                    )}
                  </div>

                  <h4 className="font-syne font-bold text-xl sm:text-2xl text-[#1C1715]">
                    {deal.campaign}
                  </h4>
                  <p className="text-xs text-[#766E6A] font-sans">
                    {deal.deliverable}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs font-jetbrains text-[#766E6A]">{deal.escrowLocked}</p>
                  <p className="font-syne font-bold text-xl sm:text-2xl text-[#1C1715]">
                    {deal.compensation}
                  </p>
                </div>
              </div>

              {/* Milestone Progress Bar & Details */}
              <div className="bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/15 space-y-2">
                <div className="flex items-center justify-between text-xs font-spaceGrotesk font-bold">
                  <span className="text-[#1C1715]">{deal.milestoneTitle}</span>
                  <span className="font-jetbrains text-[#881A20]">{deal.progressPercent}% Completed</span>
                </div>

                <div className="w-full h-2.5 bg-[#FAF6EE] border border-[#1C1715] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      deal.statusType === "REVISION_REQ"
                        ? "bg-[#881A20]"
                        : deal.statusType === "SETTLED"
                          ? "bg-emerald-600"
                          : "bg-[#EAA023]"
                    }`}
                    style={{ width: `${deal.progressPercent}%` }}
                  />
                </div>

                <p className="text-xs text-[#453E3B] font-sans leading-relaxed pt-1">
                  {deal.milestoneDetail}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1C1715]/10">
                <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-[#766E6A]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Next watchdog check in 4h 12m</span>
                </div>

                <div className="flex items-center gap-2">
                  {deal.statusType === "REVISION_REQ" && (
                    <button
                      onClick={() => showToast("Opening frame review player to inspect timestamp markers...")}
                      className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-3.5 py-1.5 rounded-lg border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] transition-all flex items-center gap-1"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>View Markers &amp; Reupload v3</span>
                    </button>
                  )}

                  {deal.statusType === "VERIFYING" && (
                    <button
                      onClick={() => showToast("Triggering instant YouTube API compliance poll...")}
                      className="retro-btn bg-[#FFFDF9] text-[#1C1715] font-spaceGrotesk font-bold text-xs px-3 py-1.5 rounded-lg border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#FAF6EE] transition-all flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Check Post Status</span>
                    </button>
                  )}

                  {deal.statusType === "SETTLED" && (
                    <button
                      onClick={() => showToast("Archiving completed collaboration receipt...")}
                      className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-3.5 py-1.5 rounded-lg border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#0F2217] transition-all flex items-center gap-1"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>View Audit Receipt</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
