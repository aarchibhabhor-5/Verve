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

interface BackendCreatorDashboard {
  kpis: {
    upcomingEscrowPaise: number;
    unlockedNetPaise: number;
    paidNetPaise: number;
    revisionQueueCount: number;
    liveAuditsCount: number;
  };
  urgentRevisions: Array<{
    collaborationId: string;
    campaignTitle: string;
    brandName: string;
    latestVersion: number;
    draftDueAt: string | null;
    comments: Array<{ id: string; timestampSec: number; text: string; resolved: boolean }>;
  }>;
  activeDeals: Array<{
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
    grossTotalPaise: number;
    tdsAmountPaise: number;
    netAmountPaise: number;
    shortUrl: string | null;
    livePostUrl: string | null;
    invoiceNumber: string | null;
  }>;
  payouts: Array<{
    id: string;
    number: string;
    campaignTitle: string;
    brandName: string;
    totalAmount: number;
    tdsAmount: number;
    netAmount: number;
    status: "LOCKED" | "UNLOCKED" | "PAID" | "VOID";
    paidAt: string | null;
  }>;
  reliability: {
    reliabilityScore: number;
    stats: { completed: number; breached: number; onTimeDrafts: number; totalDrafts: number };
  };
}

function fmtSecs(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec - Math.floor(sec)) * 100);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
}
import { downloadTdsReceiptPdf } from "@/lib/tdsPdfGenerator";
import { useCreatorNotifications } from "@/lib/creatorNotificationsContext";
import {
  Sparkles,
  Clock,
  AlertTriangle,
  Video,
  Banknote,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  ArrowRight,
  Copy,
  Check,
  X
} from "lucide-react";

type DealFilter = "ALL" | "CHANGES_REQUESTED" | "LIVE_MONITORING" | "APPROVED_TO_POST" | "COMPLETED";

export default function CreatorDashboardPage() {
  const { addNotification } = useCreatorNotifications();
  const [deals, setDeals] = useState<CreatorDealRecord[]>(INITIAL_CREATOR_DEALS);
  const [payouts, setPayouts] = useState<CreatorPayoutRecord[]>(INITIAL_CREATOR_PAYOUTS);
  const [reliabilityMeta, setReliabilityMeta] = useState({
    score: 98,
    onTimePct: 96,
    completed: 14
  });
  const [dealFilter, setDealFilter] = useState<DealFilter>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [receiptModal, setReceiptModal] = useState<CreatorPayoutRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadDashboard = useCallback(async () => {
    try {
      const data = await apiGet<BackendCreatorDashboard>("/api/v1/creator/dashboard");
      const revMap = new Map(
        data.urgentRevisions.map((r) => [r.collaborationId, r])
      );

      setDeals(
        data.activeDeals.map((d) => {
          const rev = revMap.get(d.collaborationId);
          return {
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
            nextAuditIn:
              d.status === "LIVE_MONITORING"
                ? `Day ${d.daysVerified}/${d.contractedDays} verified · active check`
                : d.milestoneLabel,
            draftVersionCount: rev?.latestVersion ?? 1,
            revisionDeadlineHours: rev ? 18 : undefined,
            revisionPins: (rev?.comments ?? []).map((cm) => ({
              id: cm.id,
              timecode: fmtSecs(cm.timestampSec),
              author: "Brand Reviewer",
              note: cm.text,
              resolved: cm.resolved
            })),
            trackingShortUrl: d.shortUrl ?? undefined,
            livePostUrl: d.livePostUrl ?? undefined,
            invoiceNumber: d.invoiceNumber ?? undefined,
            tdsAmountPaise: d.tdsAmountPaise,
            netPayoutPaise: d.netAmountPaise
          };
        })
      );

      setPayouts(
        data.payouts
          .filter((p) => p.status !== "VOID")
          .map((p) => ({
            id: p.id,
            invoiceNumber: p.number,
            campaignTitle: p.campaignTitle,
            brandName: p.brandName,
            grossPaise: p.totalAmount,
            tdsPaise: p.tdsAmount,
            netPaise: p.netAmount,
            state:
              p.status === "PAID"
                ? "PAID"
                : p.status === "UNLOCKED"
                ? "UNLOCKED"
                : "UPCOMING_LOCKED",
            etaLabel:
              p.status === "PAID"
                ? "Settled"
                : p.status === "UNLOCKED"
                ? "Ready for UPI settlement"
                : "Escrow locked until verification",
            payoutChannel: "Verified UPI"
          }))
      );

      const stats = data.reliability.stats;
      const onTimePct =
        stats.totalDrafts > 0
          ? Math.round((stats.onTimeDrafts / stats.totalDrafts) * 100)
          : 96;
      setReliabilityMeta({
        score: data.reliability.reliabilityScore,
        onTimePct,
        completed: stats.completed
      });
    } catch {
      // Unauthenticated preview keeps demo data
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const unsub = subscribeRealtime((eventName) => {
      if (
        eventName === "notification.created" ||
        eventName === "collaboration.updated" ||
        eventName === "verification.checked" ||
        eventName === "breach.detected" ||
        eventName === "draft.processed"
      ) {
        void loadDashboard();
      }
    });
    return unsub;
  }, [loadDashboard]);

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

  const filteredDeals = deals.filter((d) =>
    dealFilter === "ALL" ? true : d.status === dealFilter
  );

  const handleCopyTracking = (dealId: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => { });
    setCopiedId(dealId);
    showToast(`Copied tracking link: ${url}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handlePollCompliance = async (dealId: string) => {
    setIsPolling(true);
    if (/^[a-f0-9]{24}$/i.test(dealId)) {
      try {
        await apiPost(`/api/v1/collaborations/${encodeURIComponent(dealId)}/verify-now`);
        await loadDashboard();
        showToast("Compliance audit completed & synced to database.");
        setIsPolling(false);
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Could not verify post.");
        setIsPolling(false);
        return;
      }
    }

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

      addNotification({
        id: `cn-${Date.now()}`,
        type: "verify",
        title: "Day 03 Final Audit 200 OK · Glow Serum",
        detail: "3/3 contracted days passed! ₹17,644 net payout unlocked to your wallet.",
        time: "Just now",
        read: false,
        actionLabel: "Withdraw Payout",
        href: "/creator/earnings"
      });
      setIsPolling(false);
      showToast("Final Day 3 audit 200 OK! ₹17,644 unlocked from escrow.");
    }, 1000);
  };

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 clay-btn-plum text-white px-5 py-3.5 rounded-full flex items-center gap-3 font-jetbrains text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================
          4 CREATOR KPI SUMMARY CARDS (TOY CLAY)
          ======================================================== */}
      <div className="space-y-3">
        <CreatorSectionHeading title="Highlights" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div className="clay-card p-5 min-w-0 overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#766E6A] mb-2">
              <span className="font-bold whitespace-nowrap">UPCOMING ESCROW</span>
              <span className="w-8 h-8 rounded-2xl clay-pill bg-[#E8F1EC] text-[#173020] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="font-syne font-black text-2xl sm:text-xl xl:text-[26px] leading-tight tracking-tight text-[#1C1715] tabular-nums mb-1">
              {formatINR(upcomingEscrowGrossPaise)}
            </div>
            <p className="text-xs text-[#766E6A] font-spaceGrotesk">
              Locked in brand vaults for active deals
            </p>
          </div>

          <div className="clay-card-mint text-white p-5 min-w-0 overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#D1FAE5] mb-2">
              <span className="font-bold whitespace-nowrap">UNLOCKED NET</span>
              <span className="w-8 h-8 rounded-2xl bg-white/25 flex items-center justify-center shrink-0 shadow-[inset_0_2px_4px_rgba(255,255,255,0.5)]">
                <Banknote className="w-4 h-4 text-white" />
              </span>
            </div>
            <div className="font-syne font-black text-2xl sm:text-xl xl:text-[26px] leading-tight tracking-tight text-white tabular-nums mb-1">
              {formatINR(unlockedOrPaidNetPaise)}
            </div>
            <p className="text-xs text-white/90 font-spaceGrotesk">
              Net post-TDS payout ready / settled
            </p>
          </div>

          <div className="clay-card-blush p-5 min-w-0 overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#881A20] mb-2">
              <span className="font-bold whitespace-nowrap">REVISION QUEUE</span>
              <span className="w-8 h-8 rounded-2xl clay-btn-coral flex items-center justify-center shrink-0">
                <Video className="w-4 h-4 text-white" />
              </span>
            </div>
            <div className="font-syne font-black text-2xl sm:text-xl xl:text-[26px] leading-tight tracking-tight text-[#881A20] whitespace-nowrap mb-1">
              {revisionDeals.length} Due
            </div>
            <p className="text-xs text-[#453E3B] font-spaceGrotesk">
              {revisionDeals[0]?.revisionDeadlineHours
                ? `Submit Draft v3 within ${revisionDeals[0].revisionDeadlineHours}h`
                : "All video drafts approved"}
            </p>
          </div>

          <div className="clay-card p-5 min-w-0 overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-[10px] xl:text-[11px] font-jetbrains text-[#766E6A] mb-2">
              <span className="font-bold whitespace-nowrap">LIVE AUDITS</span>
              <span className="w-8 h-8 rounded-2xl clay-pill bg-[#FFF4DD] text-[#7A4900] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="font-syne font-black text-2xl sm:text-xl xl:text-[26px] leading-tight tracking-tight text-[#1C1715] tabular-nums whitespace-nowrap mb-1">
              {activeComplianceDeals[0]
                ? `Day ${activeComplianceDeals[0].verifiedDaysCount}/${activeComplianceDeals[0].requiredLiveDays}`
                : "All Clear"}
            </div>
            <p className="text-xs text-[#766E6A] font-spaceGrotesk">
              {totalClicks.toLocaleString("en-IN")} verified unique attribution clicks
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================
          PENDING REVISION REQUESTS ACTION PANEL (PRD 12.4)
          ======================================================== */}
      {revisionDeals.length > 0 && (
        <div className="space-y-3">
          <CreatorSectionHeading title="Review" />
          <div className="clay-card-blush p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl clay-btn-coral flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                    <span className="font-bold text-[#881A20] uppercase">
                      Pending Revision Request · Draft v{revisionDeals[0].draftVersionCount}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full clay-btn-coral text-white font-bold text-[10px]">
                      {revisionDeals[0].revisionDeadlineHours}h SLA LEFT
                    </span>
                  </div>
                  <h3 className="font-bricolage font-bold text-xl text-[#1C1715] mt-0.5">
                    {revisionDeals[0].campaignTitle} ({revisionDeals[0].brandName})
                  </h3>
                </div>
              </div>

              <Link
                href={`/creator/collaborations/${revisionDeals[0].collabId}`}
                className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-5 py-3 flex items-center gap-1.5 shrink-0"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Open Timeline Notes &amp; Upload v3</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {revisionDeals[0].revisionPins.map((pin) => (
                <div
                  key={pin.id}
                  className="clay-card-sm p-3.5 flex items-start gap-3"
                >
                  <span className="px-2.5 py-1 rounded-full clay-btn-sunny font-jetbrains font-bold text-[11px] shrink-0">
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
        </div>
      )}

      {/* ========================================================
          ACTIVE DEALS & COMPLIANCE COUNTDOWNS
          ======================================================== */}
      <div className="clay-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2D8C7]">
          <div>
            <p className="font-jetbrains text-[11px] font-bold text-[#881A20]">
              ACTIVE DEALS &amp; COMPLIANCE COUNTDOWNS
            </p>
            <h3 className="font-bricolage font-extrabold text-2xl sm:text-3xl text-[#1C1715] tracking-tight">
              Collaborations &amp; Day X/N Audits
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1.5 clay-well rounded-full font-jetbrains text-[10px]">
            {(
              [
                { key: "ALL", label: "ALL" },
                { key: "CHANGES_REQUESTED", label: "REVISIONS" },
                { key: "LIVE_MONITORING", label: "COUNTDOWN" },
                { key: "APPROVED_TO_POST", label: "POST LIVE" },
                { key: "COMPLETED", label: "UNLOCKED" }
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setDealFilter(tab.key)}
                className={`px-3 py-1.5 rounded-full font-bold transition-all ${dealFilter === tab.key
                  ? "clay-btn-plum text-white"
                  : "text-[#766E6A] hover:text-[#1C1715]"
                  }`}
              >
                {tab.label}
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
                className="clay-well p-5 space-y-4 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5 font-jetbrains text-[10px]">
                      <span className="px-2.5 py-0.5 rounded-full clay-btn-plum font-bold">
                        {deal.brandName}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full clay-pill font-bold ${deal.status === "CHANGES_REQUESTED"
                          ? "bg-[#F9ECEC] text-[#881A20]"
                          : deal.status === "COMPLETED" || deal.status === "RELEASED"
                            ? "bg-[#E8F1EC] text-[#173020]"
                            : deal.status === "APPROVED_TO_POST"
                              ? "bg-[#E8F1EC] text-[#173020]"
                              : "bg-[#FFF4DD] text-[#7A4900]"
                          }`}
                      >
                        {deal.status.replace(/_/g, " ")}
                      </span>
                      {deal.status === "LIVE_MONITORING" && (
                        <span className="px-2.5 py-0.5 rounded-full clay-btn-mint text-white font-bold">
                          DAY {deal.verifiedDaysCount}/{deal.requiredLiveDays} VERIFIED
                        </span>
                      )}
                    </div>

                    <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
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
                    <p className="text-[10px] font-jetbrains font-bold text-[#173020]">
                      Net post-10% TDS: {formatINR(deal.netPayoutPaise)}
                    </p>
                  </div>
                </div>

                {/* Compliance Countdown / Progress Bar */}
                <div className="clay-card-sm p-4 space-y-2.5">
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
                    <span className="font-jetbrains text-[11px] text-[#881A20] font-bold">
                      {progressPct}%
                    </span>
                  </div>

                  <div className="w-full h-3.5 clay-progress-track overflow-hidden p-0.5">
                    <div
                      className={`h-full transition-all duration-500 ${deal.status === "CHANGES_REQUESTED"
                        ? "clay-progress-fill-coral"
                        : deal.status === "COMPLETED" || deal.status === "RELEASED"
                          ? "clay-progress-fill-mint"
                          : "clay-progress-fill-sunny"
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
                      className="clay-btn clay-btn-white inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-jetbrains font-bold text-[#1C1715]"
                    >
                      {copiedId === deal.id ? (
                        <Check className="w-3 h-3 text-[#173020]" />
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
                        className="clay-btn clay-btn-sunny font-spaceGrotesk font-bold text-xs px-3.5 py-2 flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 text-[#7A4900] ${isPolling ? "animate-spin" : ""}`}
                        />
                        <span>Simulate Day 3 Poll</span>
                      </button>
                    )}

                    <Link
                      href={`/creator/collaborations/${deal.collabId}`}
                      className="clay-btn clay-btn-plum font-spaceGrotesk font-bold text-xs px-4 py-2 flex items-center gap-1.5"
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

      {/* ========================================================
              PAYOUTS & RELIABILITY ROW
              ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Upcoming & Unlocked Payouts Table (2 Cols) */}
        <div className="lg:col-span-2 clay-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E2D8C7]">
            <div>
              <p className="font-jetbrains text-[11px] font-bold text-[#173020]">
                PAYOUT SCHEDULE &amp; TDS BREAKDOWN
              </p>
              <h3 className="font-bricolage font-extrabold text-2xl text-[#1C1715] tracking-tight">
                Upcoming &amp; Unlocked Payouts
              </h3>
            </div>
            <Link
              href="/creator/earnings"
              className="clay-btn clay-btn-white px-3.5 py-1.5 text-xs font-jetbrains font-bold text-[#881A20]"
            >
              Full Earnings Ledger →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2D8C7] font-jetbrains text-[10px] uppercase text-[#766E6A]">
                  <th className="py-2.5 pr-3">Invoice</th>
                  <th className="py-2.5 px-3">Deal</th>
                  <th className="py-2.5 px-3">Gross / 10% TDS</th>
                  <th className="py-2.5 px-3">Net Payable</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2D8C7]">
                {payouts.map((pay) => (
                  <tr key={pay.id} className="hover:bg-[#FFFDF9]/70">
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
                        className={`px-2.5 py-0.5 rounded-full clay-pill font-bold text-[10px] ${pay.state === "PAID"
                          ? "clay-btn-mint text-white"
                          : pay.state === "UNLOCKED"
                            ? "bg-[#E8F1EC] text-[#173020]"
                            : "bg-[#FFF4DD] text-[#7A4900]"
                          }`}
                      >
                        {pay.state.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setReceiptModal(pay)}
                        className="clay-btn clay-btn-white px-3 py-1 font-jetbrains text-[10px] font-bold"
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

        {/* Creator Reliability Breakdown Card (1 Col) */}
        <div className="clay-card-lavender text-white p-6 space-y-4">
          <div className="flex items-center justify-between font-jetbrains text-xs">
            <span className="text-[#EAE7F2] font-bold">RELIABILITY SCORE</span>
            <span className="px-3 py-1 rounded-full clay-btn-sunny font-bold text-[10px]">
              {reliabilityMeta.score} / 100 · TIER 1
            </span>
          </div>
          <p className="text-xs font-sans text-white/90 leading-relaxed">
            Your on-time delivery ({reliabilityMeta.onTimePct}%) and 100% live-post compliance unlock priority ranking in
            Brand Applicant queues.
          </p>
          <div className="grid grid-cols-2 gap-2.5 pt-1 font-jetbrains text-[11px]">
            <div className="bg-white/15 rounded-2xl p-3 shadow-[inset_0_2px_6px_rgba(255,255,255,0.28)]">
              <p className="text-white/75 text-[10px]">On-Time Drafts</p>
              <p className="font-bold text-[#DAE8E0] mt-0.5">{reliabilityMeta.onTimePct}%</p>
            </div>
            <div className="bg-white/15 rounded-2xl p-3 shadow-[inset_0_2px_6px_rgba(255,255,255,0.28)]">
              <p className="text-white/75 text-[10px]">Compliance Streak</p>
              <p className="font-bold text-[#F7BE54] mt-0.5">{reliabilityMeta.completed} Deals ✓</p>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          STATUTORY TDS INVOICE / PAYOUT RECEIPT MODAL
          ======================================================== */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-[#1C1715]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="clay-card p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between border-b border-[#E2D8C7] pb-3">
              <div>
                <span className="text-[10px] font-jetbrains font-bold text-[#173020]">
                  SEC 194J · STATUTORY TDS RECEIPT
                </span>
                <h4 className="font-bricolage font-extrabold text-2xl text-[#1C1715] tracking-tight">
                  {receiptModal.invoiceNumber}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                aria-label="Close receipt modal"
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
                <span className="text-[#766E6A]">Campaign:</span>
                <span className="font-bold text-[#1C1715]">{receiptModal.campaignTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Gross Payout:</span>
                <span>{formatINR(receiptModal.grossPaise)}</span>
              </div>
              <div className="flex justify-between text-[#881A20]">
                <span>Less 10% TDS:</span>
                <span>-{formatINR(receiptModal.tdsPaise)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E2D8C7] font-bold text-sm text-[#173020]">
                <span>Net Payable:</span>
                <span>{formatINR(receiptModal.netPaise)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (/^[a-f0-9]{24}$/i.test(receiptModal.id)) {
                    try {
                      await downloadInvoicePdf(
                        receiptModal.id,
                        `TDS-Receipt-${receiptModal.invoiceNumber}.pdf`
                      );
                      showToast(`Downloaded TDS-Receipt-${receiptModal.invoiceNumber}.pdf`);
                      setReceiptModal(null);
                      return;
                    } catch (err) {
                      showToast(err instanceof ApiError ? err.message : "PDF unlocks after verification.");
                      return;
                    }
                  }
                  const filename = downloadTdsReceiptPdf(receiptModal);
                  showToast(`Downloaded ${filename}`);
                  setReceiptModal(null);
                }}
                className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-5 py-2.5"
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
