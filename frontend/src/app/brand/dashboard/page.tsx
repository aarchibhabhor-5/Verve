"use client";

import React, { useState } from "react";
import {
  FolderKanban,
  Wallet,
  Video,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  ExternalLink,
  Sparkles,
  ArrowRight,
  Filter,
  Eye,
  FileText,
  AlertOctagon,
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
    actionHref: "/brand/dashboard"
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

export default function BrandDashboardPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);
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

  const handleSimulateCheck = () => {
    setIsSimulating(true);
    showToast("BullMQ worker queued: Instant YouTube Shorts compliance audit triggered...");
    setTimeout(() => {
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
      setIsSimulating(false);
      showToast("Verification 200 OK! Payout settlement unlocked.");
    }, 1200);
  };

  const handleSimulateBreach = () => {
    setIsSimulating(true);
    showToast("Simulating creator post deletion on live YouTube URL...");
    setTimeout(() => {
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
      setIsSimulating(false);
      showToast("Breach confirmed! Escrow frozen in vault.");
    }, 1200);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#5E1015] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs animate-bounce">
          <Sparkles className="w-4 h-4 text-[#F8ECEE]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner (Editorial Lookbook / Clean with Forest Green Escrow Accents) */}
      <div className="bg-[#FFFDF9] text-[#1C1715] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg hover:border-[#EAA023] transition-colors flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        {/* Subtle decorative background watermark */}
        <div className="absolute right-0 bottom-0 text-[10vw] font-bebas text-[#173020]/5 select-none pointer-events-none leading-none -mb-4 -mr-4">
          ESCROW
        </div>

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 bg-[#E8F1EC] border-2 border-[#173020]/30 rounded-full px-3 py-1 text-[11px] font-mono text-[#173020] font-bold mb-3 shadow-retro-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-[#173020]" />
            <span>[SECURED] · ORGANIZATION: SKINCARE CO · ESCROW VAULT</span>
          </div>
          <h2 className="font-bebas text-3xl sm:text-5xl tracking-wide uppercase text-[#1C1715] leading-none mb-2">
            Brand Command Center
          </h2>
          <p className="text-xs sm:text-sm text-[#453E3B] max-w-xl font-sans leading-relaxed">
            All influencer campaign funds remain locked in segregated escrow. BullMQ background workers verify live posts 24/7. Payouts unlock only after contracted days are completed.
          </p>
        </div>

        {/* Live Simulation Controls */}
        <div className="relative z-10 flex flex-col sm:flex-row items-stretch gap-2.5 w-full md:w-auto">
          <button
            onClick={handleSimulateCheck}
            disabled={isSimulating}
            className="retro-btn bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#0F2217] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSimulating ? "animate-spin" : ""}`} />
            <span>Verify Live Posts Now</span>
          </button>
          <button
            onClick={handleSimulateBreach}
            disabled={isSimulating}
            className="retro-btn bg-[#FAF6EE] text-[#5E1015] font-mono font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#F8ECEE] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#5E1015]" />
            <span>Simulate Breach</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          4 CORE KPI CARDS (PRD §12.3)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* KPI 1: Active Campaigns */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono">[CAMPAIGNS]</span>
              <FolderKanban className="w-4 h-4 text-[#5E1015]" />
            </div>
            <div className="font-bebas text-4xl text-[#1C1715] leading-none mb-1">
              3 RUNNING
            </div>
            <p className="text-xs text-[#766E6A] font-mono">
              1 Draft · 1 Settled · 1 Completed
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10">
            <div className="flex justify-between text-[11px] font-mono mb-1.5">
              <span>Creator Slots:</span>
              <span className="font-bold text-[#173020] font-mono">[17 / 20 FILLED (85%)]</span>
            </div>
            <div className="w-full h-2 bg-[#FAF6EE] border border-[#1C1715] rounded-full overflow-hidden">
              <div className="h-full bg-[#173020]" style={{ width: "85%" }}></div>
            </div>
          </div>
        </div>

        {/* KPI 2: Locked Escrow */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono text-[#173020] bg-[#E8F1EC] px-2 py-0.5 rounded border border-[#173020]/20">
                [SECURED_VAULT]
              </span>
              <ShieldCheck className="w-4 h-4 text-[#173020]" />
            </div>
            <div className="font-bebas text-4xl text-[#173020] leading-none mb-1">
              ₹2,55,000
            </div>
            <p className="text-xs text-[#766E6A] font-mono">
              Segregated in Reserve Ledger
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#766E6A]">Wallet Available:</span>
            <span className="font-bold text-[#173020] font-mono">[AVAILABLE]: ₹95,000</span>
          </div>
        </div>

        {/* KPI 3: Pending Draft Reviews */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono">[REVIEW_QUEUE]</span>
              <Video className="w-4 h-4 text-[#5E1015]" />
            </div>
            <div className="font-bebas text-4xl text-[#5E1015] leading-none mb-1">
              2 AWAITING
            </div>
            <p className="text-xs text-[#766E6A] font-mono">
              Frame-accurate video reviews
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#5E1015] font-bold font-mono">[ALERT]: 1 Nudge Triggered (&gt;48h)</span>
            <span className="text-xs">⚡</span>
          </div>
        </div>

        {/* KPI 4: Total Verified Clicks */}
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all flex flex-col justify-between cursor-pointer">
          <div>
            <div className="flex items-center justify-between text-xs font-mono text-[#766E6A] mb-3">
              <span className="font-bold uppercase tracking-wider font-mono">[AUDIT_PASS] CLICKS</span>
              <TrendingUp className="w-4 h-4 text-[#173020]" />
            </div>
            <div className="font-bebas text-4xl text-[#1C1715] leading-none mb-1">
              48,290
            </div>
            <p className="text-xs text-[#766E6A] font-mono">
              98.4% Unique Non-Bot Clicks
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1C1715]/10 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#766E6A]">Redirect Latency:</span>
            <span className="font-bold text-[#173020] font-mono">[LATENCY]: p95 19ms (Redis)</span>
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
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b-2 border-[#1C1715]">
              <div>
                <h3 className="font-bebas text-2xl tracking-wide uppercase text-[#1C1715]">
                  Live Campaigns &amp; Collaborations
                </h3>
                <p className="text-xs font-mono text-[#766E6A]">
                  Active creator contracts under autonomous escrow protection
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 p-1 bg-[#FAF6EE] border border-[#1C1715]/20 rounded-lg text-xs font-mono">
                <button
                  onClick={() => setCampaignTab("ALL")}
                  className={`px-2.5 py-1 rounded font-bold transition-all ${
                    campaignTab === "ALL"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                  }`}
                >
                  [ALL (3)]
                </button>
                <button
                  onClick={() => setCampaignTab("ACTIVE")}
                  className={`px-2.5 py-1 rounded font-bold transition-all ${
                    campaignTab === "ACTIVE"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                  }`}
                >
                  [ACTIVE]
                </button>
                <button
                  onClick={() => setCampaignTab("REVIEW")}
                  className={`px-2.5 py-1 rounded font-bold transition-all ${
                    campaignTab === "REVIEW"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#766E6A] hover:text-[#1C1715]"
                  }`}
                >
                  [REVIEW]
                </button>
              </div>
            </div>

            {/* Campaign Cards List (Crisp White Paper Cards) */}
            <div className="space-y-4 mt-6">
              {/* Campaign 1: Glow Hydration */}
              <div className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3 cursor-pointer">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2 py-0.5 rounded">
                        [CMP-2026-001]
                      </span>
                      <span className="text-xs font-mono font-bold text-[#173020] bg-[#E8F1EC] border border-[#173020]/30 px-2 py-0.5 rounded-full flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        [LIVE_MONITORING]
                      </span>
                    </div>
                    <h4 className="font-bebas text-xl sm:text-2xl tracking-wide uppercase text-[#1C1715]">
                      Glow Hydration Serum
                    </h4>
                    <p className="text-xs text-[#766E6A] font-sans">
                      D2C Skincare · 5 Slots · YouTube Shorts · Fixed ₹15,000 + CPC Bonus
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs font-mono text-[#766E6A]">[LOCKED_ESCROW]</p>
                    <p className="font-bebas text-2xl text-[#142B1D] leading-none">₹75,000</p>
                  </div>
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
                      onClick={handleSimulateCheck}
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2 py-0.5 rounded">
                        [CMP-2026-002]
                      </span>
                      <span className="text-xs font-mono font-bold text-amber-900 bg-amber-100 border border-amber-400 px-2 py-0.5 rounded-full flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-amber-700" />
                        [DRAFT_IN_REVIEW]
                      </span>
                    </div>
                    <h4 className="font-bebas text-xl sm:text-2xl tracking-wide uppercase text-[#1C1715]">
                      Tranca Heavyweight Hoodie
                    </h4>
                    <p className="text-xs text-[#766E6A] font-sans">
                      Streetwear Apparel · 8 Slots · YouTube Shorts · Fixed Base ₹20,000
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs font-mono text-[#766E6A]">[LOCKED_ESCROW]</p>
                    <p className="font-bebas text-2xl text-[#5E1015] leading-none">₹1,20,000</p>
                  </div>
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
                    href="#video-review"
                    onClick={() => showToast("Opening frame-accurate video review player...")}
                    className="retro-btn px-3 py-1.5 rounded-lg border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-bold text-xs hover:bg-[#490C10] transition-all flex items-center gap-1.5 shadow-retro-sm"
                  >
                    <Video className="w-3.5 h-3.5 text-[#FAF6EE]" />
                    <span>Review Video Draft →</span>
                  </a>
                </div>
              </div>

              {/* Campaign 3: HyperVolt Energy Crunch */}
              <div className="p-4 sm:p-5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-3 cursor-pointer">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2 py-0.5 rounded">
                        [CMP-2026-003]
                      </span>
                      <span className="text-xs font-mono font-bold text-blue-900 bg-blue-100 border border-blue-400 px-2 py-0.5 rounded-full flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-blue-700" />
                        [SETTLED &amp; UNLOCKED]
                      </span>
                    </div>
                    <h4 className="font-bebas text-xl sm:text-2xl tracking-wide uppercase text-[#1C1715]">
                      HyperVolt Energy Crunch
                    </h4>
                    <p className="text-xs text-[#766E6A] font-sans">
                      Healthy Snacking · 4 Slots · Instagram Reels · Contract Completed
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs font-mono text-[#766E6A]">[PAYOUT_RELEASED]</p>
                    <p className="font-bebas text-2xl text-[#142B1D] leading-none">₹60,000</p>
                  </div>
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
          </div>
        </div>

        {/* Right Column (5 cols): Live Compliance & Breach Alerts (Socket.IO Feed) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg">
            <div className="flex items-center justify-between pb-4 border-b-2 border-[#1C1715]">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></div>
                <div>
                  <h3 className="font-bebas text-2xl tracking-wide uppercase text-[#1C1715]">
                    Live Compliance Feed
                  </h3>
                  <p className="text-xs font-mono text-[#766E6A]">
                    BullMQ Background Worker Events (Socket.IO)
                  </p>
                </div>
              </div>

              {/* Feed Filters */}
              <div className="flex items-center gap-1 text-[11px] font-mono">
                <button
                  onClick={() => setFilterType("ALL")}
                  className={`px-2 py-0.5 rounded font-bold ${
                    filterType === "ALL" ? "bg-[#5E1015] text-white" : "text-[#766E6A]"
                  }`}
                >
                  [ALL]
                </button>
                <button
                  onClick={() => setFilterType("BREACH")}
                  className={`px-2 py-0.5 rounded font-bold ${
                    filterType === "BREACH" ? "bg-rose-700 text-white" : "text-[#766E6A]"
                  }`}
                >
                  [BREACH]
                </button>
                <button
                  onClick={() => setFilterType("VERIFY")}
                  className={`px-2 py-0.5 rounded font-bold ${
                    filterType === "VERIFY" ? "bg-[#173020] text-white" : "text-[#766E6A]"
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
                  className={`p-4 rounded-xl border-2 transition-all hover:border-[#EAA023] hover:shadow-retro-mustard cursor-pointer ${
                    alert.type === "breach"
                      ? "bg-rose-50 border-rose-600 shadow-retro-sm"
                      : alert.type === "verify"
                        ? "bg-[#E8F1EC] border-[#173020]/40 shadow-retro-sm"
                        : alert.type === "draft"
                          ? "bg-amber-50/70 border-amber-500 shadow-retro-sm"
                          : "bg-[#FFFDF9] border-[#1C1715] shadow-retro-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                      alert.type === "breach"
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
                      <button
                        onClick={() => showToast(`Triggered: ${alert.actionLabel}`)}
                        className={`font-bold hover:underline flex items-center gap-1 ${
                          alert.type === "breach" ? "text-rose-700 font-bold" : "text-[#173020] font-bold"
                        }`}
                      >
                        <span>{alert.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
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
