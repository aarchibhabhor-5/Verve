"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import CircularCarousel from "@/components/CircularCarousel/CircularCarousel";
import { apiGet, apiPost, ApiError } from "@/lib/apiClient";
import { formatINR } from "@/lib/brandMockData";
import { subscribeRealtime } from "@/lib/socketClient";
import {
  FolderKanban,
  Video,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  Eye,
  FileText,
  RefreshCw
} from "lucide-react";

interface AlertItem {
  id: string;
  type: "breach" | "verify" | "draft" | "settle";
  title: string;
  campaign: string;
  creator: string;
  detail: string;
  time: string;
  badge: string;
  actionLabel?: string;
  actionHref?: string;
}

interface BrandDashboardResponse {
  organization: { id: string; name: string; slug: string; orgRole: string | null };
  kpis: {
    activeCampaigns: number;
    openCampaigns: number;
    lockedEscrowPaise: number;
    availableWalletPaise: number;
    totalReservePaise: number;
    pendingDraftReviews: number;
    verifiedClicks: number;
    liveMonitoringDeals: number;
    breachedDeals: number;
  };
  campaigns: Array<{
    id: string;
    code: string;
    title: string;
    coverImage?: string;
    productCategory: string;
    compensationType: string;
    payoutPerCreator: number;
    slots: number;
    slotsFilled: number;
    applicantCount: number;
    budgetTotal: number;
    budgetCommitted: number;
    applicationDeadline: string;
    status: string;
  }>;
  pendingReviews: Array<{
    collaborationId: string;
    campaignId: string;
    campaignTitle: string;
    creatorName: string;
    latestVersion: number;
    uploadedAt: string;
  }>;
  monitoringDeals: Array<{
    collaborationId: string;
    campaignTitle: string;
    creatorName: string;
    status: "LIVE_MONITORING" | "BREACHED";
    daysVerified: number;
    contractedDays: number;
    verifiedClicks: number;
    breach?: { reason: string | null };
  }>;
  notifications: {
    items: Array<{
      id: string;
      type: string;
      title: string;
      body: string;
      actionLabel: string;
      link: string;
      createdAt: string;
    }>;
    unreadCount: number;
  };
}

function mapAlertType(rawType: string): AlertItem["type"] {
  if (rawType === "breach") return "breach";
  if (rawType === "draft" || rawType === "revision") return "draft";
  if (rawType === "payout" || rawType === "settle") return "settle";
  return "verify";
}

function formatCompactAgo(iso?: string): string {
  if (!iso) return "Just now";
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return "Just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

const INITIAL_ALERTS: AlertItem[] = [
  {
    id: "a-1",
    type: "breach",
    title: "BREACH DETECTED · Video Removed",
    campaign: "Tranca Heavyweight Hoodie",
    creator: "Kabir Verma (@kabirstreets)",
    detail: "YouTube check returned 404. BullMQ paused release. Escrow remains frozen in vault.",
    time: "2m ago",
    badge: "[ESCROW_FROZEN]",
    actionLabel: "Resolve Breach",
    actionHref: "/brand/wallet"
  },
  {
    id: "a-2",
    type: "draft",
    title: "Draft v2 Transcoded (720p Ready)",
    campaign: "Tranca Heavyweight Hoodie",
    creator: "Aarchi (@aarchicreates)",
    detail: "Transcoding complete. 2 timestamped feedback pins updated: @00:14.02 and @00:26.15.",
    time: "14m ago",
    badge: "[REVIEW_READY]",
    actionLabel: "Review Draft",
    actionHref: "/brand/collaborations/collab-2/review"
  },
  {
    id: "a-3",
    type: "verify",
    title: "Day 02 Audit Passed 200 OK",
    campaign: "Glow Hydration Serum",
    creator: "Pooja Sharma (@poojaglows)",
    detail: "Video active, #ad verified, brand tracking link intact. Next check in 24 hours.",
    time: "1h ago",
    badge: "[AUDIT_PASS 2/3]",
    actionLabel: "View Live Short",
    actionHref: "https://youtube.com"
  },
  {
    id: "a-4",
    type: "settle",
    title: "Escrow Unlocked & Settled",
    campaign: "HyperVolt Energy Crunch",
    creator: "Rohan Mehra (@rohanfit)",
    detail: "3-day contract complete. ₹60,000 paid via UPI. Statutory 10% TDS receipt archived.",
    time: "3h ago",
    badge: "[SETTLED]",
    actionLabel: "Invoice PDF",
    actionHref: "/brand/wallet"
  }
];

const CAROUSEL_ITEMS = [
  { src: "/carousel/slide-1.jpg", alt: "Creator unboxing desk setup", title: "Unboxing Studio" },
  { src: "/carousel/slide-2.jpg", alt: "Editorial Chanel Chance fragrance shoot", title: "Chanel Chance" },
  { src: "/carousel/slide-3.jpg", alt: "Fashion atelier fitting session", title: "Atelier Craft" },
  { src: "/carousel/slide-4.jpg", alt: "Live Colorfully bathtub body care campaign", title: "Body Care" },
  { src: "/carousel/slide-5.png", alt: "Artisan gin and grapefruit cocktail", title: "Botanical Spirits" },
  { src: "/carousel/slide-6.jpg", alt: "Salus & Naked Botanicals skincare set", title: "Natural Skincare" },
  { src: "/carousel/slide-7.jpg", alt: "Lilac eyewear showcase", title: "Optical Drop" },
  { src: "/carousel/slide-8.jpg", alt: "Lilac Mary Jane footwear campaign", title: "Editorial Footwear" },
  { src: "/carousel/slide-9.jpg", alt: "Minimalist canvas sneakers street look", title: "Street Footwear" },
  { src: "/carousel/slide-10.jpg", alt: "Skateboarder kickflip sneakers", title: "Skate Culture" },
];

export default function BrandDashboardPage() {
  const [isCarouselRotating, setIsCarouselRotating] = useState(false);
  const carouselWrapperRef = useRef<HTMLDivElement | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);
  const [dashboard, setDashboard] = useState<BrandDashboardResponse | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await apiGet<BrandDashboardResponse>("/api/v1/brand/dashboard");
      setDashboard(data);
      if (Array.isArray(data.notifications?.items) && data.notifications.items.length > 0) {
        setAlerts(
          data.notifications.items.map((n) => ({
            id: n.id,
            type: mapAlertType(n.type),
            title: n.title,
            campaign: data.organization.name,
            creator: data.organization.name,
            detail: n.body,
            time: formatCompactAgo(n.createdAt),
            badge:
              n.type === "breach"
                ? "[ESCROW_FROZEN]"
                : n.type === "draft"
                ? "[REVIEW_READY]"
                : n.type === "payout" || n.type === "settle"
                ? "[SETTLED]"
                : "[AUDIT_PASS]",
            actionLabel: n.actionLabel || "Inspect",
            actionHref: n.link || "/brand/dashboard"
          }))
        );
      }
    } catch {
      // Unauthenticated preview keeps demo showcase payload
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const unsubscribe = subscribeRealtime((eventName) => {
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
    return unsubscribe;
  }, [loadDashboard]);

  useEffect(() => {
    const checkScrollAndVisibility = () => {
      const el = carouselWrapperRef.current;
      if (!el) return;

      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollY <= 10) {
        setIsCarouselRotating(false);
        return;
      }

      const rect = el.getBoundingClientRect();
      const headerEl = document.querySelector("header");
      const topBoundary = headerEl ? headerEl.getBoundingClientRect().bottom : 0;
      const bottomBoundary = window.innerHeight;

      const visibleTop = Math.max(rect.top, topBoundary);
      const visibleBottom = Math.min(rect.bottom, bottomBoundary);
      const visibleHeight = Math.max(0, visibleBottom - visibleTop);
      const visibleRatio = rect.height > 0 ? visibleHeight / rect.height : 0;

      // Start rotating once scrolled down and more than half (>55%) is visible;
      // stop when half or all of the carousel scrolls off the page.
      setIsCarouselRotating(visibleRatio > 0.55);
    };

    checkScrollAndVisibility();
    window.addEventListener("scroll", checkScrollAndVisibility, { passive: true });
    window.addEventListener("resize", checkScrollAndVisibility, { passive: true });
    return () => {
      window.removeEventListener("scroll", checkScrollAndVisibility);
      window.removeEventListener("resize", checkScrollAndVisibility);
    };
  }, []);
  const [filterType, setFilterType] = useState<string>("ALL");
  const [campaignTab, setCampaignTab] = useState<string>("ALL");
  const [isSimulating, setIsSimulating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredAlerts = alerts.filter((a) => {
    if (filterType === "ALL") return true;
    if (filterType === "BREACH") return a.type === "breach";
    if (filterType === "VERIFY") return a.type === "verify";
    if (filterType === "DRAFT") return a.type === "draft";
    return true;
  });

  const handleSimulateCheck = async (targetCollabId?: string) => {
    const targetId =
      targetCollabId ||
      dashboard?.monitoringDeals?.find((d) => d.status === "LIVE_MONITORING")?.collaborationId;

    setIsSimulating(true);
    try {
      if (targetId) {
        await apiPost(`/api/v1/collaborations/${encodeURIComponent(targetId)}/verify-now`);
        await loadDashboard();
        showToast("Verification check passed and synced to live database.");
        return;
      }

      showToast("BullMQ worker queued: Instant compliance audit simulated...");
      const newAlert: AlertItem = {
        id: `a-${Date.now()}`,
        type: "verify",
        title: "Day 03 Verification Confirmed ✓",
        campaign: "Glow Hydration Serum",
        creator: "Pooja Sharma (@poojaglows)",
        detail: "API audit passed. Final 24h interval confirmed. Automated settlement queued.",
        time: "Just now",
        badge: "[VERIFIED 3/3]",
        actionLabel: "View Log",
        actionHref: "/brand/dashboard"
      };
      setAlerts((prev) => [newAlert, ...prev]);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not run live verification.");
    } finally {
      setIsSimulating(false);
    }
  };

  const handleSimulateBreach = async () => {
    setIsSimulating(true);
    try {
      const liveDeal = dashboard?.monitoringDeals?.find((d) => d.status === "LIVE_MONITORING");
      if (liveDeal) {
        const detail = await apiGet<{
          collaboration: { livePostUrl?: string };
        }>(`/api/v1/collaborations/${encodeURIComponent(liveDeal.collaborationId)}`);
        const postUrl = detail.collaboration.livePostUrl ?? "";
        const match = postUrl.match(/\/demo-post\/([^/?#]+)/);
        if (match?.[1]) {
          await apiPost(`/api/v1/demo/posts/${encodeURIComponent(match[1])}/delete`);
          await apiPost(
            `/api/v1/collaborations/${encodeURIComponent(liveDeal.collaborationId)}/verify-now`
          );
          await loadDashboard();
          showToast("Demo post deleted -> Breach detected & escrow frozen automatically!");
          return;
        }
      }

      const newAlert: AlertItem = {
        id: `a-${Date.now()}`,
        type: "breach",
        title: "CRITICAL BREACH · Post Deleted by Creator",
        campaign: "Glow Hydration Serum",
        creator: "Simulated Creator",
        detail: "HTTP 404 Video Unavailable. Release worker stopped. Brand alert emitted via Socket.IO.",
        time: "Just now",
        badge: "[BREACH_CONFIRMED]",
        actionLabel: "Refund Escrow",
        actionHref: "/brand/wallet"
      };
      setAlerts((prev) => [newAlert, ...prev]);
      showToast("Breach confirmed! Escrow frozen in vault.");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Breach check failed.");
    } finally {
      setIsSimulating(false);
    }
  };

  const totalSlotsFilled =
    dashboard?.campaigns.reduce((s, c) => s + c.slotsFilled, 0) ?? 17;
  const totalSlotsMax =
    dashboard?.campaigns.reduce((s, c) => s + c.slots, 0) ?? 20;
  const slotsPct = totalSlotsMax > 0 ? Math.min(100, Math.round((totalSlotsFilled / totalSlotsMax) * 100)) : 85;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-[#5E1015] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs animate-bounce">
            <Sparkles className="w-4 h-4 text-[#F8ECEE]" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header Banner (Editorial Lookbook / Clean Monograph) */}
        <div className="bg-[#FFFDF9] text-[#1C1715] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg hover:border-[#EAA023] transition-colors relative overflow-hidden flex flex-col gap-6">
          <div className="relative z-10 space-y-3">
            <h2 className="font-instrument text-4xl sm:text-5xl lg:text-6xl tracking-tight text-[#1C1715] leading-tight whitespace-normal sm:whitespace-nowrap">
              Brand Command Center
            </h2>

            <p className="text-xs sm:text-sm text-[#453E3B] max-w-3xl font-sans leading-relaxed">
              Check anytime if a creator&apos;s post is still live. If it&apos;s missing, simulate a breach to instantly cancel the escrow and protect your funds.
            </p>
          </div>

          {/* Action Controls Toolbar Brought Down Under The Text */}
          <div className="relative z-10 pt-4 border-t border-[#1C1715]/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => void handleSimulateCheck()}
                disabled={isSimulating}
                className="retro-btn bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#0F2217] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSimulating ? "animate-spin" : ""}`} />
                <span>Verify Live Posts Now</span>
              </button>
              <button
                onClick={() => void handleSimulateBreach()}
                disabled={isSimulating}
                className="retro-btn bg-[#FAF6EE] text-[#5E1015] font-mono font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#F8ECEE] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[#5E1015]" />
                <span>Simulate Breach</span>
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================
            3D CIRCULAR CAROUSEL ANIMATION (Post-Command Center)
            ======================================================== */}
        <div
          ref={carouselWrapperRef}
          className="w-full h-[300px] sm:h-[330px] relative"
        >
          <CircularCarousel
            items={CAROUSEL_ITEMS}
            preset="cylinder"
            intro="rise"
            cardWidth={210}
            aspectRatio={1}
            gap={25}
            autoplay={isCarouselRotating ? "drift" : "off"}
            speed={14}
            momentum={0.15}
            snap={false}
            pauseOnHover={false}
            respectReducedMotion={false}
            fadeColor="#FAF6EE"
            innerShade={0.45}
            cornerRadius={14}
          />
        </div>

      {/* ========================================================
          4 CORE KPI CARDS (PRD §12.3)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* KPI 1: Active Campaigns */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono text-[11px]">[CAMPAIGNS]</span>
              <FolderKanban className="w-4 h-4 text-[#5E1015]" />
            </div>
            <div className="flex items-baseline gap-2 mb-1.5">
              <span className="font-newsreader font-bold text-3xl sm:text-4xl text-[#1C1715] leading-none tabular-nums">
                {dashboard ? dashboard.kpis.activeCampaigns : 3}
              </span>
              <span className="text-[10px] font-mono font-bold text-[#173020] bg-[#E8F1EC] border border-[#173020]/25 px-2 py-0.5 rounded uppercase">
                RUNNING
              </span>
            </div>
            <p className="text-[11px] text-[#766E6A] font-mono truncate">
              {dashboard
                ? `${dashboard.kpis.openCampaigns} Open · ${dashboard.kpis.liveMonitoringDeals} Live Audits`
                : "1 Draft · 1 Settled · 1 Live"}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10">
            <div className="flex justify-between text-[11px] font-mono mb-1.5">
              <span className="text-[#766E6A]">Creator Slots:</span>
              <span className="font-bold text-[#173020] font-mono">
                [{totalSlotsFilled}/{totalSlotsMax} FILLED]
              </span>
            </div>
            <div className="w-full h-2 bg-[#FAF6EE] border border-[#1C1715] rounded-full overflow-hidden">
              <div className="h-full bg-[#173020]" style={{ width: `${slotsPct}%` }}></div>
            </div>
          </div>
        </div>

        {/* KPI 2: Locked Escrow */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono text-[10px] text-[#173020] bg-[#E8F1EC] px-2 py-0.5 rounded border border-[#173020]/20">
                [SECURED_VAULT]
              </span>
              <ShieldCheck className="w-4 h-4 text-[#173020]" />
            </div>
            <div className="flex items-baseline gap-1.5 mb-1.5">
              <span className="font-newsreader font-bold text-2xl sm:text-3xl text-[#173020] leading-none tabular-nums tracking-tight">
                {dashboard ? formatINR(dashboard.kpis.lockedEscrowPaise) : "₹2,55,000"}
              </span>
            </div>
            <p className="text-[11px] text-[#766E6A] font-mono truncate">
              Segregated in Reserve Ledger
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#766E6A]">Wallet Free:</span>
            <span className="font-bold text-[#173020] font-mono">
              [AVAIL]:{" "}
              {dashboard
                ? formatINR(dashboard.kpis.availableWalletPaise)
                : "₹95k"}
            </span>
          </div>
        </div>

        {/* KPI 3: Pending Draft Reviews */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono text-[11px]">[REVIEW_QUEUE]</span>
              <Video className="w-4 h-4 text-[#5E1015]" />
            </div>
            <div className="flex items-baseline gap-2 mb-1.5">
              <span className="font-newsreader font-bold text-3xl sm:text-4xl text-[#5E1015] leading-none tabular-nums">
                {dashboard ? dashboard.kpis.pendingDraftReviews : 2}
              </span>
              <span className="text-[10px] font-mono font-bold text-[#5E1015] bg-[#F8ECEE] border border-[#5E1015]/30 px-2 py-0.5 rounded uppercase">
                AWAITING
              </span>
            </div>
            <p className="text-[11px] text-[#766E6A] font-mono truncate">
              Frame-accurate video reviews
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#5E1015] font-bold font-mono">
              {dashboard && dashboard.kpis.breachedDeals > 0
                ? `[ALERT]: ${dashboard.kpis.breachedDeals} Breach Frozen`
                : "[ALERT]: Ready for Review"}
            </span>
            <span className="text-xs">⚡</span>
          </div>
        </div>

        {/* KPI 4: Total Verified Clicks */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono text-[11px]">[AUDIT_PASS]</span>
              <TrendingUp className="w-4 h-4 text-[#173020]" />
            </div>
            <div className="flex items-baseline gap-1.5 mb-1.5">
              <span className="font-newsreader font-bold text-2xl sm:text-3xl text-[#1C1715] leading-none tabular-nums tracking-tight">
                {(dashboard ? dashboard.kpis.verifiedClicks : 48290).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-mono text-[#766E6A]">CLICKS</span>
            </div>
            <p className="text-[11px] text-[#766E6A] font-mono truncate">
              98.4% Unique Non-Bot Clicks
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#766E6A]">Latency:</span>
            <span className="font-bold text-[#173020] font-mono">[p95 19ms Redis]</span>
          </div>
        </div>
      </div>

      {/* ========================================================
          TWO-COLUMN WORKSPACE:
          LEFT: ACTIVE CAMPAIGNS & CREATORS
          RIGHT: LIVE COMPLIANCE & BREACH FEED (Socket.IO)
          ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (7 cols): Campaigns & Collaborations */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg">
            <div className="pb-4 border-b-2 border-[#1C1715] space-y-2.5">
              <div>
                <h3 className="font-instrument text-2xl sm:text-3xl text-[#1C1715] tracking-tight whitespace-nowrap">
                  Live Campaigns &amp; Collaborations
                </h3>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-mono text-[#173020] bg-[#E8F1EC] border border-[#173020]/25 px-2.5 py-0.5 rounded-full font-bold whitespace-nowrap shrink-0">
                    [{dashboard ? dashboard.campaigns.length : 3} CONTRACTS]
                  </span>
                  <p className="text-xs font-mono text-[#766E6A]">
                    Active creator contracts under autonomous escrow protection
                  </p>
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1 p-0.5 bg-[#FAF6EE] border border-[#1C1715]/20 rounded-lg text-xs font-mono self-start sm:self-auto shrink-0 whitespace-nowrap">
                  <button
                    onClick={() => setCampaignTab("ALL")}
                    className={`px-2.5 py-1 rounded font-bold transition-all whitespace-nowrap ${campaignTab === "ALL"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                      }`}
                  >
                    [ALL ({dashboard ? dashboard.campaigns.length : 3})]
                  </button>
                  <button
                    onClick={() => setCampaignTab("ACTIVE")}
                    className={`px-2.5 py-1 rounded font-bold transition-all whitespace-nowrap ${campaignTab === "ACTIVE"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                      }`}
                  >
                    [ACTIVE]
                  </button>
                  <button
                    onClick={() => setCampaignTab("REVIEW")}
                    className={`px-2.5 py-1 rounded font-bold transition-all whitespace-nowrap ${campaignTab === "REVIEW"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                      }`}
                  >
                    [REVIEW]
                  </button>
                </div>
              </div>
            </div>

            {/* Live Hydrated Backend Cards (when authenticated) */}
            {dashboard ? (
              <div className="space-y-4 mt-6">
                {dashboard.pendingReviews
                  .filter(() => campaignTab === "ALL" || campaignTab === "REVIEW")
                  .map((rev) => (
                    <div
                      key={rev.collaborationId}
                      className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-amber-900 bg-amber-100 border border-amber-400 px-2.5 py-0.5 rounded-full">
                          [DRAFT_v{rev.latestVersion} · REVIEW_READY]
                        </span>
                        <span className="text-xs font-mono text-[#766E6A]">
                          {formatCompactAgo(rev.uploadedAt)}
                        </span>
                      </div>
                      <h4 className="font-instrument text-2xl sm:text-3xl text-[#1C1715]">
                        {rev.campaignTitle}
                      </h4>
                      <div className="bg-[#FAF6EE] p-3 rounded-lg border border-[#1C1715]/15 flex items-center justify-between gap-3 text-xs font-mono">
                        <span className="font-bold text-[#1C1715]">{rev.creatorName}</span>
                        <Link
                          href={`/brand/collaborations/${rev.collaborationId}/review`}
                          className="retro-btn px-3 py-1.5 rounded-lg border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-bold text-xs flex items-center gap-1.5 shadow-retro-sm"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Review Draft →</span>
                        </Link>
                      </div>
                    </div>
                  ))}

                {dashboard.monitoringDeals
                  .filter(() => campaignTab === "ALL" || campaignTab === "ACTIVE")
                  .map((deal) => (
                    <div
                      key={deal.collaborationId}
                      className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                            deal.status === "BREACHED"
                              ? "bg-rose-100 text-rose-800 border-rose-400"
                              : "bg-[#E8F1EC] text-[#173020] border-[#173020]/30"
                          }`}
                        >
                          [{deal.status} · DAY {deal.daysVerified}/{deal.contractedDays}]
                        </span>
                        <span className="text-xs font-mono font-bold text-[#173020]">
                          {deal.verifiedClicks.toLocaleString("en-IN")} verified clicks
                        </span>
                      </div>
                      <h4 className="font-instrument text-2xl sm:text-3xl text-[#1C1715]">
                        {deal.campaignTitle}
                      </h4>
                      <div className="bg-[#FAF6EE] p-3 rounded-lg border border-[#1C1715]/15 flex items-center justify-between gap-3 text-xs font-mono">
                        <span className="font-bold text-[#1C1715]">{deal.creatorName}</span>
                        {deal.status === "BREACHED" ? (
                          <Link
                            href="/brand/wallet"
                            className="px-3 py-1.5 rounded-lg border border-[#1C1715] bg-rose-700 text-white font-bold text-xs shadow-retro-sm"
                          >
                            Resolve Breach →
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSimulateCheck(deal.collaborationId)}
                            className="px-3 py-1.5 rounded-lg border border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-bold text-xs shadow-retro-sm flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Audit Now</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                {dashboard.campaigns
                  .filter((c) => campaignTab === "ALL" || c.status === "OPEN" || c.status === "ACTIVE")
                  .slice(0, 4)
                  .map((cmp) => (
                    <div
                      key={cmp.id}
                      className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono font-bold bg-[#5E1015] text-[#FAF6EE] px-2 py-0.5 rounded">
                            [{cmp.code}]
                          </span>
                          <span className="text-[11px] font-mono font-bold text-[#173020]">
                            [{cmp.status}]
                          </span>
                        </div>
                        <h4 className="font-instrument text-2xl text-[#1C1715]">{cmp.title}</h4>
                        <p className="text-xs font-mono text-[#766E6A]">
                          {cmp.slotsFilled}/{cmp.slots} Slots · {cmp.applicantCount} Applicants · Committed{" "}
                          {formatINR(cmp.budgetCommitted)}
                        </p>
                      </div>
                      <Link
                        href={`/brand/campaigns/${cmp.id}`}
                        className="retro-btn px-3.5 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono font-bold text-xs text-[#1C1715] hover:bg-[#F8ECEE] shrink-0"
                      >
                        Manage →
                      </Link>
                    </div>
                  ))}
              </div>
            ) : (
            <div className="space-y-4 mt-6">
              {/* Campaign 1: Glow Hydration */}
              <div className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3 cursor-pointer">
                {/* Header: Badges & Escrow Price Tag at top, price below it */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                      [CMP-2026-001]
                    </span>
                    <span className="text-xs font-mono font-bold text-[#173020] bg-[#E8F1EC] border border-[#173020]/30 px-2 py-0.5 rounded-full flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      [LIVE_MONITORING]
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-mono text-[#766E6A] whitespace-nowrap leading-none mb-1">
                      [LOCKED_ESCROW]
                    </p>
                    <p className="font-newsreader font-semibold text-2xl sm:text-3xl text-[#142B1D] leading-none tabular-nums whitespace-nowrap">
                      ₹75,000
                    </p>
                  </div>
                </div>

                {/* Title & Subtitle Below */}
                <div>
                  <h4 className="font-instrument text-2xl sm:text-3xl text-[#1C1715] tracking-tight whitespace-nowrap">
                    Glow Hydration Serum
                  </h4>
                  <p className="text-xs text-[#766E6A] font-sans mt-0.5">
                    D2C Skincare · 5 Slots · YouTube Shorts · Fixed ₹15,000 + CPC Bonus
                  </p>
                </div>

                {/* Progress & Creator Info */}
                <div className="bg-[#FAF6EE] p-3 rounded-lg border border-[#1C1715]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#173020] text-[#FAF6EE] flex items-center justify-center font-bold text-xs border border-[#1C1715]">
                      PS
                    </div>
                    <div>
                      <p className="font-bold text-[#1C1715]">Pooja Sharma (@poojaglows)</p>
                      <p className="text-[11px] text-[#173020] font-bold">[AUDIT_PASS 2/3] Verified</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <a
                      href="https://youtube.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-[#1C1715] bg-[#FFFDF9] text-[#1C1715] font-bold text-xs hover:bg-[#FAF6EE] transition-colors flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Live Post</span>
                    </a>
                    <button
                      onClick={() => void handleSimulateCheck()}
                      className="px-3 py-1.5 rounded-lg border border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-bold text-xs hover:bg-[#0F2217] transition-colors flex items-center gap-1 shadow-retro-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Audit Now</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Campaign 2: Tranca Heavyweight Hoodie */}
              <div className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3 cursor-pointer">
                {/* Header: Badges & Escrow Price Tag at top, price below it */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                      [CMP-2026-002]
                    </span>
                    <span className="text-xs font-mono font-bold text-amber-900 bg-amber-100 border border-amber-400 px-2 py-0.5 rounded-full flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <Clock className="w-3 h-3 text-amber-700" />
                      [DRAFT_IN_REVIEW]
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-mono text-[#766E6A] whitespace-nowrap leading-none mb-1">
                      [LOCKED_ESCROW]
                    </p>
                    <p className="font-newsreader font-semibold text-2xl sm:text-3xl text-[#5E1015] leading-none tabular-nums whitespace-nowrap">
                      ₹1,20,000
                    </p>
                  </div>
                </div>

                {/* Title & Subtitle Below */}
                <div>
                  <h4 className="font-instrument text-2xl sm:text-3xl text-[#1C1715] tracking-tight whitespace-nowrap">
                    Tranca Heavyweight Hoodie
                  </h4>
                  <p className="text-xs text-[#766E6A] font-sans mt-0.5">
                    Streetwear Apparel · 8 Slots · YouTube Shorts · Fixed Base ₹20,000
                  </p>
                </div>

                <div className="bg-[#FAF6EE] p-3 rounded-lg border border-[#1C1715]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#142B1D] text-[#FAF6EE] flex items-center justify-center font-bold text-xs border border-[#1C1715]">
                      KV
                    </div>
                    <div>
                      <p className="font-bold text-[#1C1715]">Kabir Verma (@kabirstreets)</p>
                      <p className="text-[11px] text-[#5E1015] font-bold">[DRAFT_v2] Uploaded (2 comments)</p>
                    </div>
                  </div>

                  <a
                    href="/brand/collaborations/collab-2/review"
                    className="retro-btn px-3 py-1.5 rounded-lg border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-bold text-xs hover:bg-[#490C10] transition-all flex items-center gap-1.5 shadow-retro-sm"
                  >
                    <Video className="w-3.5 h-3.5 text-[#FAF6EE]" />
                    <span>Review Video Draft →</span>
                  </a>
                </div>
              </div>

              {/* Campaign 3: HyperVolt Energy Crunch */}
              <div className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3 cursor-pointer">
                {/* Header: Badges & Escrow Price Tag at top, price below it */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                      [CMP-2026-003]
                    </span>
                    <span className="text-xs font-mono font-bold text-blue-900 bg-blue-100 border border-blue-400 px-2 py-0.5 rounded-full flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3 h-3 text-blue-700" />
                      [SETTLED &amp; UNLOCKED]
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-mono text-[#766E6A] whitespace-nowrap leading-none mb-1">
                      [PAYOUT_RELEASED]
                    </p>
                    <p className="font-newsreader font-semibold text-2xl sm:text-3xl text-[#142B1D] leading-none tabular-nums whitespace-nowrap">
                      ₹60,000
                    </p>
                  </div>
                </div>

                {/* Title & Subtitle Below */}
                <div>
                  <h4 className="font-instrument text-2xl sm:text-3xl text-[#1C1715] tracking-tight whitespace-nowrap">
                    HyperVolt Energy Crunch
                  </h4>
                  <p className="text-xs text-[#766E6A] font-sans mt-0.5">
                    Healthy Snacking · 4 Slots · Instagram Reels · Contract Completed
                  </p>
                </div>

                <div className="bg-[#FAF6EE] p-3 rounded-lg border border-[#1C1715]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#5E1015] text-[#FAF6EE] flex items-center justify-center font-bold text-xs border border-[#1C1715]">
                      RM
                    </div>
                    <div>
                      <p className="font-bold text-[#1C1715]">Rohan Mehra (@rohanfit)</p>
                      <p className="text-[11px] text-emerald-800 font-bold">[VERIFIED 3/3] · Net ₹54,000 paid</p>
                    </div>
                  </div>

                  <a
                    href="/brand/wallet"
                    className="px-3 py-1.5 rounded-lg border border-[#1C1715] bg-[#FFFDF9] text-[#1C1715] font-bold text-xs hover:bg-[#FAF6EE] transition-colors flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Download Invoice PDF</span>
                  </a>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Live Compliance & Breach Alerts (Socket.IO Feed) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg">
            <div className="pb-4 border-b-2 border-[#1C1715] space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0"></div>
                <h3 className="font-instrument text-2xl sm:text-3xl text-[#1C1715] tracking-tight whitespace-nowrap">
                  Live Compliance Feed
                </h3>
              </div>

              <div>
                <span className="text-[10px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-full font-bold whitespace-nowrap inline-block">
                  ● ACTIVE
                </span>
              </div>

              <div>
                <p className="text-xs font-mono text-[#766E6A] whitespace-nowrap">
                  BullMQ Worker Events (Socket.IO)
                </p>
              </div>

              {/* Feed Filters ("the card placed below it") */}
              <div className="flex items-center gap-1 p-0.5 bg-[#FAF6EE] border border-[#1C1715]/20 rounded-lg text-[11px] font-mono shrink-0 whitespace-nowrap w-fit">
                <button
                  onClick={() => setFilterType("ALL")}
                  className={`px-2 py-0.5 rounded font-bold transition-all whitespace-nowrap ${filterType === "ALL" ? "bg-[#5E1015] text-white" : "text-[#766E6A] hover:text-[#1C1715]"
                    }`}
                >
                  [ALL]
                </button>
                <button
                  onClick={() => setFilterType("BREACH")}
                  className={`px-2 py-0.5 rounded font-bold transition-all whitespace-nowrap ${filterType === "BREACH" ? "bg-rose-700 text-white" : "text-[#766E6A] hover:text-[#1C1715]"
                    }`}
                >
                  [BREACH]
                </button>
                <button
                  onClick={() => setFilterType("VERIFY")}
                  className={`px-2 py-0.5 rounded font-bold transition-all whitespace-nowrap ${filterType === "VERIFY" ? "bg-[#173020] text-white" : "text-[#766E6A] hover:text-[#1C1715]"
                    }`}
                >
                  [AUDIT_PASS]
                </button>
              </div>
            </div>

            {/* Live Feed Event Stream */}
            <div className="mt-4 space-y-3.5">
              {filteredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-4 rounded-xl border-2 transition-all hover:border-[#EAA023] hover:shadow-retro-mustard cursor-pointer ${alert.type === "breach"
                    ? "bg-rose-50 border-rose-600 shadow-retro-sm"
                    : alert.type === "verify"
                      ? "bg-[#E8F1EC] border-[#173020]/40 shadow-retro-sm"
                      : alert.type === "draft"
                        ? "bg-amber-50/70 border-amber-500 shadow-retro-sm"
                        : "bg-[#FFFDF9] border-[#1C1715] shadow-retro-sm"
                    }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${alert.type === "breach"
                      ? "bg-rose-100 text-rose-800 border-rose-300"
                      : alert.type === "verify"
                        ? "bg-[#173020] text-[#FAF6EE] border-[#173020]"
                        : alert.type === "draft"
                          ? "bg-amber-100 text-amber-900 border-amber-300"
                          : "bg-[#F8ECEE] text-[#5E1015] border-[#5E1015]/30"
                      }`}>
                      {alert.badge}
                    </span>
                    <span className="text-[11px] font-mono text-[#766E6A]">
                      {alert.time}
                    </span>
                  </div>

                  <h5 className="font-mono text-xs font-bold text-[#1C1715] mb-1">
                    {alert.title}
                  </h5>

                  <p className="text-xs text-[#453E3B] font-sans leading-relaxed mb-2.5">
                    {alert.detail}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-[#1C1715]/10 text-[11px] font-mono">
                    <span className="text-[#766E6A] truncate max-w-[180px]">
                      {alert.creator}
                    </span>

                    {alert.actionLabel && (
                      <a
                        href={alert.actionHref || "/brand/dashboard"}
                        target={alert.actionHref?.startsWith("http") ? "_blank" : undefined}
                        rel={alert.actionHref?.startsWith("http") ? "noopener noreferrer" : undefined}
                        className={`font-bold hover:underline flex items-center gap-1 ${alert.type === "breach" ? "text-rose-700 font-bold" : "text-[#173020] font-bold"
                          }`}
                      >
                        <span>{alert.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Escrow Mechanism Explainer Card (Verve Deep Forest Green) */}
            <div className="mt-6 p-4 rounded-xl bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-2 cursor-pointer">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>[SECURED] STATE MACHINE GUARANTEE</span>
              </div>
              <p className="text-[11px] text-[#FAF6EE]/80 font-sans leading-relaxed">
                Funds never leave escrow until all contracted verification checks return 200 OK. If a creator deletes a post or strips the tracking URL, BullMQ workers halt payout release instantly.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
