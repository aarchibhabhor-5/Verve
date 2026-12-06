"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  INITIAL_CREATOR_DEALS,
  INITIAL_CREATOR_PAYOUTS,
  INITIAL_CREATOR_NOTIFICATIONS,
  CreatorDealRecord,
  CreatorPayoutRecord,
  CreatorNotificationItem,
  formatINR
} from "@/lib/creatorMockData";
import {
  Sparkles,
  Zap,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Video,
  Banknote,
  ShieldCheck,
  TrendingUp,
  FileCheck2,
  Bell,
  RefreshCw,
  ArrowRight,
  Copy,
  Check,
  X
} from "lucide-react";

type DealFilter = "ALL" | "CHANGES_REQUESTED" | "LIVE_MONITORING" | "APPROVED_TO_POST" | "COMPLETED";

export default function CreatorDashboardPage() {
  const [deals, setDeals] = useState<CreatorDealRecord[]>(INITIAL_CREATOR_DEALS);
  const [payouts, setPayouts] = useState<CreatorPayoutRecord[]>(INITIAL_CREATOR_PAYOUTS);
  const [notifications, setNotifications] = useState<CreatorNotificationItem[]>(
    INITIAL_CREATOR_NOTIFICATIONS
  );
  const [dealFilter, setDealFilter] = useState<DealFilter>("ALL");
  const [notifFilter, setNotifFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [receiptModal, setReceiptModal] = useState<CreatorPayoutRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Live aggregated metrics computed from state
  const unlockedOrPaidNetPaise = payouts
    .filter((p) => p.state === "UNLOCKED" || p.state === "PAID")
    .reduce((acc, p) => acc + p.netPaise, 0);

  const upcomingEscrowGrossPaise = payouts
    .filter((p) => p.state === "UPCOMING_LOCKED")
    .reduce((acc, p) => acc + p.grossPaise, 0);

  const revisionDeals = deals.filter((d) => d.status === "CHANGES_REQUESTED");
  const activeComplianceDeals = deals.filter((d) => d.status === "LIVE_MONITORING");
  const totalClicks = deals.reduce((acc, d) => acc + d.uniqueClicks, 0);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredDeals = deals.filter((d) =>
    dealFilter === "ALL" ? true : d.status === dealFilter
  );

  const visibleNotifications = notifications.filter((n) =>
    notifFilter === "ALL" ? true : !n.read
  );

  const handleCopyTracking = (dealId: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(dealId);
    showToast(`Copied tracking link: ${url}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleWithdrawUnlocked = () => {
    const unlockedIds = payouts.filter((p) => p.state === "UNLOCKED").map((p) => p.id);
    if (unlockedIds.length === 0) {
      showToast("All unlocked payouts have already been settled to UPI.");
      return;
    }

    setPayouts((prev) =>
      prev.map((p) =>
        p.state === "UNLOCKED"
          ? { ...p, state: "PAID", etaLabel: "Settled via UPI · UTR #VRV849201" }
          : p
      )
    );
    setDeals((prev) =>
      prev.map((d) =>
        d.status === "COMPLETED" ? { ...d, status: "RELEASED" } : d
      )
    );
    setNotifications((prev) => [
      {
        id: `cn-${Date.now()}`,
        type: "payout",
        title: "UPI Payout Settled · ₹54,000",
        detail: "Transferred to aarchi@okhdfcbank with Form 16A TDS receipt generated.",
        time: "Just now",
        read: false,
        actionLabel: "View Earnings",
        href: "/creator/earnings"
      },
      ...prev
    ]);
    showToast("Dispatched ₹54,000 to linked UPI ID: aarchi@okhdfcbank");
  };

  const handlePollCompliance = (dealId: string) => {
    setIsPolling(true);
    showToast("Checking YouTube Shorts compliance (URL 200 OK, #ad tag, tracking link)...");
    setTimeout(() => {
      setDeals((prev) =>
        prev.map((d) => {
          if (d.id !== dealId) return d;
          const nextDays = Math.min(d.requiredLiveDays, d.verifiedDaysCount + 1);
          const completed = nextDays >= d.requiredLiveDays;
          return {
            ...d,
            verifiedDaysCount: nextDays,
            status: completed ? "COMPLETED" : d.status,
            nextAuditIn: completed ? "Contract fulfilled · 3/3 passed" : "Next check in 24h"
          };
        })
      );

      setPayouts((prev) =>
        prev.map((p) =>
          p.invoiceNumber === "CF-2026-0002"
            ? { ...p, state: "UNLOCKED", etaLabel: "Ready for UPI settlement", payoutChannel: "aarchi@okhdfcbank" }
            : p
        )
      );

      setNotifications((prev) => [
        {
          id: `cn-${Date.now()}`,
          type: "verify",
          title: "Day 03 Final Audit 200 OK · Glow Serum",
          detail: "3/3 contracted days passed! ₹17,644 net payout unlocked to your wallet.",
          time: "Just now",
          read: false,
          actionLabel: "Withdraw Payout",
          href: "/creator/earnings"
        },
        ...prev
      ]);
      setIsPolling(false);
      showToast("Final Day 3 audit 200 OK! ₹17,644 unlocked from escrow.");
    }, 1000);
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unlockedPayout = payouts.find((p) => p.state === "UNLOCKED");

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1C1715] text-[#FAF6EE] border-2 border-[#EAA023] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-jetbrains text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================
          UNLOCKED PAYOUT HERO BANNER
          ======================================================== */}
      <div className="relative bg-gradient-to-r from-[#FFF4DD] via-[#FAF6EE] to-[#FFF4DD] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg overflow-hidden">
        <div className="absolute right-6 -top-6 rotate-12 select-none pointer-events-none opacity-15 text-[88px] font-syne font-black text-[#EAA023]">
          ESCROW
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-[#EAA023] text-[#1C1715] border-2 border-[#1C1715] rounded-full px-3 py-0.5 text-xs font-jetbrains font-bold shadow-retro-sm">
              <Zap className="w-3.5 h-3.5 fill-[#1C1715]" />
              <span>
                {unlockedPayout
                  ? "[PAYOUT_UNLOCKED] READY TO SETTLE"
                  : "[SETTLED] PAYOUT DISPATCHED"}
              </span>
            </div>

            <h2 className="font-syne font-black text-3xl sm:text-4xl lg:text-5xl text-[#1C1715] tracking-tight leading-tight">
              {formatINR(unlockedOrPaidNetPaise)}{" "}
              {unlockedPayout ? "Payout Unlocked" : "Settled to UPI"}
            </h2>

            <p className="text-xs sm:text-sm text-[#453E3B] font-sans max-w-2xl leading-relaxed">
              Verified daily checks automatically release pre-funded escrow once your live post
              completes its contracted days, with statutory 10% TDS (Sec 194J) accounted transparently.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <button
              type="button"
              onClick={handleWithdrawUnlocked}
              className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-5 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#0F2217] transition-all flex items-center gap-2"
            >
              <Banknote className="w-4 h-4 text-emerald-400" />
              <span>{unlockedPayout ? "Withdraw to UPI →" : "Settled to UPI ✓"}</span>
            </button>

            <button
              type="button"
              onClick={() => setReceiptModal(payouts[0])}
              className="retro-btn bg-[#FFFDF9] text-[#1C1715] font-spaceGrotesk font-bold text-xs px-4 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#FAF6EE] transition-all flex items-center gap-2"
            >
              <FileCheck2 className="w-4 h-4 text-[#881A20]" />
              <span>TDS Receipt (10%)</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          4 CREATOR KPI SUMMARY CARDS
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#766E6A] mb-2">
            <span className="font-bold whitespace-nowrap">[UPCOMING_ESCROW]</span>
            <ShieldCheck className="w-4 h-4 text-[#173020] shrink-0" />
          </div>
          <div className="font-syne font-black text-2xl sm:text-xl xl:text-[28px] leading-tight tracking-tight text-[#1C1715] tabular-nums mb-1">
            {formatINR(upcomingEscrowGrossPaise)}
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            Locked in brand vaults for active deals
          </p>
        </div>

        <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-emerald-300 mb-2">
            <span className="font-bold whitespace-nowrap">[UNLOCKED_NET]</span>
            <Banknote className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="font-syne font-black text-2xl sm:text-xl xl:text-[28px] leading-tight tracking-tight text-[#FAF6EE] tabular-nums mb-1">
            {formatINR(unlockedOrPaidNetPaise)}
          </div>
          <p className="text-xs text-[#FAF6EE]/80 font-spaceGrotesk">
            Net post-TDS payout ready / settled
          </p>
        </div>

        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#881A20] mb-2">
            <span className="font-bold whitespace-nowrap">[REVISION_QUEUE]</span>
            <Video className="w-4 h-4 text-[#881A20] shrink-0" />
          </div>
          <div className="font-syne font-black text-2xl sm:text-xl xl:text-[28px] leading-tight tracking-tight text-[#881A20] whitespace-nowrap mb-1">
            {revisionDeals.length} Due
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            {revisionDeals[0]?.revisionDeadlineHours
              ? `Submit Draft v3 within ${revisionDeals[0].revisionDeadlineHours}h`
              : "All video drafts approved"}
          </p>
        </div>

        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#766E6A] mb-2">
            <span className="font-bold whitespace-nowrap">[LIVE_AUDITS]</span>
            <TrendingUp className="w-4 h-4 text-[#EAA023] shrink-0" />
          </div>
          <div className="font-syne font-black text-2xl sm:text-xl xl:text-[28px] leading-tight tracking-tight text-[#1C1715] tabular-nums whitespace-nowrap mb-1">
            {activeComplianceDeals[0]
              ? `Day ${activeComplianceDeals[0].verifiedDaysCount}/${activeComplianceDeals[0].requiredLiveDays}`
              : "All Clear"}
          </div>
          <p className="text-xs text-[#766E6A] font-spaceGrotesk">
            {totalClicks.toLocaleString("en-IN")} verified unique attribution clicks
          </p>
        </div>
      </div>

      {/* ========================================================
          PENDING REVISION REQUESTS ACTION PANEL (PRD 12.4)
          ======================================================== */}
      {revisionDeals.length > 0 && (
        <div className="bg-[#FFF9F9] border-2 border-[#881A20] rounded-retro-xl p-5 sm:p-6 shadow-retro space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#881A20] text-[#FAF6EE] flex items-center justify-center border-2 border-[#1C1715] shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 font-jetbrains text-[11px]">
                  <span className="font-bold text-[#881A20] uppercase">
                    Pending Revision Request · Draft v{revisionDeals[0].draftVersionCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#881A20] text-[#FAF6EE] font-bold">
                    {revisionDeals[0].revisionDeadlineHours}h SLA LEFT
                  </span>
                </div>
                <h3 className="font-syne font-bold text-xl text-[#1C1715]">
                  {revisionDeals[0].campaignTitle} ({revisionDeals[0].brandName})
                </h3>
              </div>
            </div>

            <Link
              href={`/creator/collaborations/${revisionDeals[0].collabId}`}
              className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] flex items-center gap-1.5 shrink-0"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Open Timeline Notes &amp; Upload v3</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {revisionDeals[0].revisionPins.map((pin) => (
              <div
                key={pin.id}
                className="bg-[#FFFDF9] border border-[#1C1715]/25 rounded-xl p-3.5 flex items-start gap-3"
              >
                <span className="px-2 py-0.5 rounded bg-[#1C1715] text-[#EAA023] font-jetbrains font-bold text-[11px] shrink-0">
                  @{pin.timecode}
                </span>
                <div className="text-xs">
                  <p className="font-sans font-semibold text-[#1C1715]">{pin.note}</p>
                  <p className="font-jetbrains text-[10px] text-[#766E6A] mt-0.5">
                    Pinned by {pin.author}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
          MAIN 2-COLUMN SECTION: DEALS + PAYOUTS | NOTIFICATION FEED
          ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT (2 Cols): Active Deals + Compliance Countdowns + Payouts */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Deals & Compliance Countdowns */}
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b-2 border-[#1C1715]">
              <div>
                <p className="font-jetbrains text-[11px] font-bold text-[#881A20]">
                  [ACTIVE_DEALS &amp; COMPLIANCE_COUNTDOWNS]
                </p>
                <h3 className="font-syne font-bold text-2xl sm:text-3xl text-[#1C1715]">
                  Collaborations &amp; Day X/N Audits
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF6EE] border border-[#1C1715]/25 rounded-xl font-jetbrains text-[10px]">
                {(
                  [
                    { key: "ALL", label: "ALL" },
                    { key: "CHANGES_REQUESTED", label: "REVISIONS" },
                    { key: "LIVE_MONITORING", label: "COUNTDOWN" },
                    { key: "APPROVED_TO_POST", label: "POST_LIVE" },
                    { key: "COMPLETED", label: "UNLOCKED" }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setDealFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                      dealFilter === tab.key
                        ? "bg-[#1C1715] text-[#EAA023]"
                        : "text-[#766E6A] hover:text-[#1C1715]"
                    }`}
                  >
                    [{tab.label}]
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {filteredDeals.map((deal) => {
                const progressPct =
                  deal.status === "LIVE_MONITORING"
                    ? Math.round((deal.verifiedDaysCount / deal.requiredLiveDays) * 100)
                    : deal.status === "COMPLETED" || deal.status === "RELEASED"
                    ? 100
                    : deal.status === "APPROVED_TO_POST"
                    ? 70
                    : 35;

                return (
                  <div
                    key={deal.id}
                    className="p-5 rounded-retro-lg border-2 border-[#1C1715] bg-[#FAF6EE]/60 hover:border-[#EAA023] transition-colors space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5 font-jetbrains text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-[#1C1715] text-[#FAF6EE] font-bold">
                            {deal.brandName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold border ${
                              deal.status === "CHANGES_REQUESTED"
                                ? "bg-rose-100 text-rose-800 border-rose-300"
                                : deal.status === "COMPLETED" || deal.status === "RELEASED"
                                ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                : deal.status === "APPROVED_TO_POST"
                                ? "bg-[#E8F1EC] text-[#173020] border-[#173020]/30"
                                : "bg-[#FFF4DD] text-[#B8780E] border-[#EAA023]"
                            }`}
                          >
                            [{deal.status}]
                          </span>
                          {deal.status === "LIVE_MONITORING" && (
                            <span className="px-2 py-0.5 rounded-full bg-[#173020] text-emerald-300 font-bold">
                              DAY {deal.verifiedDaysCount}/{deal.requiredLiveDays} VERIFIED
                            </span>
                          )}
                        </div>

                        <h4 className="font-syne font-bold text-xl text-[#1C1715]">
                          {deal.campaignTitle}
                        </h4>
                        <p className="text-xs text-[#766E6A] font-sans mt-0.5">
                          {deal.deliverableSummary}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-[11px] font-jetbrains text-[#766E6A]">
                          Gross Fee {deal.cpcRatePaise > 0 ? `+ ₹${deal.cpcRatePaise / 100}/click` : "Fixed"}
                        </p>
                        <p className="font-syne font-black text-xl text-[#1C1715] tabular-nums">
                          {formatINR(deal.basePayoutPaise + deal.earnedBonusPaise)}
                        </p>
                        <p className="text-[10px] font-jetbrains text-[#173020]">
                          Net post-10% TDS: {formatINR(deal.netPayoutPaise)}
                        </p>
                      </div>
                    </div>

                    {/* Compliance Countdown / Progress Bar */}
                    <div className="bg-[#FFFDF9] p-3.5 rounded-xl border border-[#1C1715]/20 space-y-2">
                      <div className="flex items-center justify-between text-xs font-spaceGrotesk font-bold">
                        <span className="text-[#1C1715]">
                          {deal.status === "LIVE_MONITORING"
                            ? `Live Post Compliance Countdown: Day ${deal.verifiedDaysCount} of ${deal.requiredLiveDays}`
                            : deal.status === "CHANGES_REQUESTED"
                            ? `Revision Requested (${deal.revisionPins.length} timeline pins · Draft v${deal.draftVersionCount})`
                            : deal.status === "APPROVED_TO_POST"
                            ? "Draft Approved — Publish Live URL to Start 3-Day Watchdog"
                            : "3-Day Contract Audit Passed 100%"}
                        </span>
                        <span className="font-jetbrains text-[11px] text-[#881A20]">
                          {progressPct}%
                        </span>
                      </div>

                      <div className="w-full h-2.5 bg-[#FAF6EE] border border-[#1C1715] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            deal.status === "CHANGES_REQUESTED"
                              ? "bg-[#881A20]"
                              : deal.status === "COMPLETED" || deal.status === "RELEASED"
                              ? "bg-emerald-600"
                              : "bg-[#EAA023]"
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-jetbrains text-[#766E6A]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {deal.nextAuditIn}
                        </span>
                        {deal.uniqueClicks > 0 && (
                          <span className="text-[#173020] font-bold">
                            {deal.uniqueClicks.toLocaleString("en-IN")} clicks (+
                            {formatINR(deal.earnedBonusPaise)})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {deal.trackingShortUrl ? (
                        <button
                          type="button"
                          onClick={() => handleCopyTracking(deal.id, deal.trackingShortUrl!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/30 text-[11px] font-jetbrains text-[#1C1715] hover:border-[#1C1715]"
                        >
                          {copiedId === deal.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 text-[#766E6A]" />
                          )}
                          <span>{deal.trackingShortUrl}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-jetbrains text-[#766E6A]">
                          Tracking link unlocks upon draft approval
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        {deal.status === "LIVE_MONITORING" && (
                          <button
                            type="button"
                            disabled={isPolling}
                            onClick={() => handlePollCompliance(deal.id)}
                            className="retro-btn bg-[#FFFDF9] text-[#1C1715] font-spaceGrotesk font-bold text-xs px-3 py-1.5 rounded-lg border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#FFF4DD] flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 text-[#173020] ${
                                isPolling ? "animate-spin" : ""
                              }`}
                            />
                            <span>Simulate Day 3 Poll</span>
                          </button>
                        )}

                        <Link
                          href={`/creator/collaborations/${deal.collabId}`}
                          className="retro-btn bg-[#1C1715] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-3.5 py-1.5 rounded-lg border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#881A20] flex items-center gap-1.5"
                        >
                          <span>
                            {deal.status === "CHANGES_REQUESTED"
                              ? "Fix & Reupload"
                              : deal.status === "APPROVED_TO_POST"
                              ? "Submit Live Post"
                              : "Open Studio"}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Upcoming & Unlocked Payouts Table (PRD 12.4) */}
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b-2 border-[#1C1715]">
              <div>
                <p className="font-jetbrains text-[11px] font-bold text-[#173020]">
                  [PAYOUT_SCHEDULE &amp; TDS_BREAKDOWN]
                </p>
                <h3 className="font-syne font-bold text-2xl text-[#1C1715]">
                  Upcoming &amp; Unlocked Payouts
                </h3>
              </div>
              <Link
                href="/creator/earnings"
                className="text-xs font-jetbrains font-bold text-[#881A20] hover:underline"
              >
                Full Earnings Ledger →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-[#1C1715] font-jetbrains text-[10px] uppercase text-[#766E6A]">
                    <th className="py-2.5 pr-3">Invoice</th>
                    <th className="py-2.5 px-3">Deal</th>
                    <th className="py-2.5 px-3">Gross / 10% TDS</th>
                    <th className="py-2.5 px-3">Net Payable</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1715]/10">
                  {payouts.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#FAF6EE]/70">
                      <td className="py-3 pr-3 font-jetbrains font-bold text-[#1C1715]">
                        {pay.invoiceNumber}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-[#1C1715]">{pay.campaignTitle}</p>
                        <p className="font-jetbrains text-[10px] text-[#766E6A]">{pay.etaLabel}</p>
                      </td>
                      <td className="py-3 px-3 font-jetbrains">
                        <span className="text-[#1C1715] font-bold">{formatINR(pay.grossPaise)}</span>
                        <span className="block text-[10px] text-[#766E6A]">
                          -{formatINR(pay.tdsPaise)} TDS
                        </span>
                      </td>
                      <td className="py-3 px-3 font-syne font-black text-base text-[#173020] tabular-nums">
                        {formatINR(pay.netPaise)}
                      </td>
                      <td className="py-3 px-3 font-jetbrains">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            pay.state === "PAID"
                              ? "bg-[#173020] text-[#FAF6EE]"
                              : pay.state === "UNLOCKED"
                              ? "bg-[#E8F1EC] text-[#173020] border border-[#173020]/30"
                              : "bg-[#FFF4DD] text-[#B8780E]"
                          }`}
                        >
                          [{pay.state}]
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setReceiptModal(pay)}
                          className="px-2.5 py-1 rounded-lg border border-[#1C1715]/30 bg-[#FFFDF9] font-jetbrains text-[10px] font-bold hover:border-[#1C1715]"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT (1 Col): Notification Feed + Reliability Breakdown */}
        <div className="space-y-6">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-4">
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#1C1715]">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#881A20]" />
                <h3 className="font-syne font-bold text-xl text-[#1C1715]">
                  Notification Feed
                </h3>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#881A20] text-[#FAF6EE] font-jetbrains text-[10px] font-bold">
                    {unreadCount}
                  </span>
                )}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-jetbrains font-bold text-[#881A20] hover:underline"
                >
                  Mark read
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#FAF6EE] border border-[#1C1715]/20 rounded-xl font-jetbrains text-[10px]">
              {(["ALL", "UNREAD"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setNotifFilter(tab)}
                  className={`flex-1 py-1 rounded-lg font-bold ${
                    notifFilter === tab
                      ? "bg-[#EAA023] text-[#1C1715]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                  }`}
                >
                  [{tab}]
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-0.5">
              {visibleNotifications.length === 0 ? (
                <p className="py-8 text-center font-jetbrains text-xs text-[#766E6A]">
                  All caught up — zero unread notifications.
                </p>
              ) : (
                visibleNotifications.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-xl border-2 transition-all space-y-1.5 ${
                      item.read
                        ? "bg-[#FAF6EE]/50 border-[#1C1715]/15"
                        : "bg-[#FFFDF9] border-[#1C1715] shadow-retro-sm"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-jetbrains text-[10px]">
                      <span
                        className={`font-bold ${
                          item.type === "revision"
                            ? "text-[#881A20]"
                            : item.type === "verify"
                            ? "text-emerald-700"
                            : item.type === "payout"
                            ? "text-[#B8780E]"
                            : "text-[#173020]"
                        }`}
                      >
                        [{item.type.toUpperCase()}]
                      </span>
                      <span className="text-[#766E6A]">{item.time}</span>
                    </div>
                    <p className="font-spaceGrotesk font-bold text-xs text-[#1C1715]">
                      {item.title}
                    </p>
                    <p className="font-sans text-[11px] text-[#453E3B] leading-snug">
                      {item.detail}
                    </p>
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 pt-1 font-jetbrains text-[10px] font-bold text-[#881A20] hover:underline"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Creator Reliability Breakdown Card */}
          <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro space-y-3">
            <div className="flex items-center justify-between font-jetbrains text-xs">
              <span className="text-emerald-300 font-bold">[RELIABILITY_SCORE]</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EAA023] text-[#1C1715] font-bold text-[10px]">
                98 / 100 · TIER 1
              </span>
            </div>
            <p className="text-xs font-sans text-[#FAF6EE]/85 leading-relaxed">
              Your on-time delivery (96%) and 100% live-post compliance unlock priority ranking in
              Brand Applicant queues.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 font-jetbrains text-[11px]">
              <div className="bg-[#1E3B27] p-2.5 rounded-lg border border-[#FAF6EE]/15">
                <p className="text-[#FAF6EE]/60 text-[10px]">On-Time Drafts</p>
                <p className="font-bold text-emerald-300">96%</p>
              </div>
              <div className="bg-[#1E3B27] p-2.5 rounded-lg border border-[#FAF6EE]/15">
                <p className="text-[#FAF6EE]/60 text-[10px]">Compliance Streak</p>
                <p className="font-bold text-[#EAA023]">14 Deals ✓</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          STATUTORY TDS INVOICE / PAYOUT RECEIPT MODAL
          ======================================================== */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-[#1C1715]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-xl max-w-md w-full space-y-4">
            <div className="flex items-start justify-between border-b-2 border-[#1C1715] pb-3">
              <div>
                <span className="text-[10px] font-jetbrains font-bold text-[#173020]">
                  SEC 194J · STATUTORY TDS RECEIPT
                </span>
                <h4 className="font-syne font-bold text-2xl text-[#1C1715]">
                  {receiptModal.invoiceNumber}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                aria-label="Close receipt modal"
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
                <span className="text-[#766E6A]">Campaign:</span>
                <span className="font-bold">{receiptModal.campaignTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Gross Payout:</span>
                <span>{formatINR(receiptModal.grossPaise)}</span>
              </div>
              <div className="flex justify-between text-[#881A20]">
                <span>Less 10% TDS:</span>
                <span>-{formatINR(receiptModal.tdsPaise)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#1C1715]/15 font-bold text-sm text-[#173020]">
                <span>Net Payable:</span>
                <span>{formatINR(receiptModal.netPaise)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  showToast(`Downloaded ${receiptModal.invoiceNumber}.pdf (Simulated)`);
                  setReceiptModal(null);
                }}
                className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm"
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
