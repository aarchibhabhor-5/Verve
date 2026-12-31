"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiGet, apiPost, ApiError } from "@/lib/apiClient";
import {
  INITIAL_CAMPAIGNS,
  CampaignRecord,
  CampaignStatus,
  formatINR,
  getCustomCampaigns,
  resolveCategoryCoverImage,
  saveCustomCampaign
} from "@/lib/brandMockData";

interface BackendCampaignDoc {
  _id?: string;
  id?: string;
  code: string;
  title: string;
  productCategory: string;
  targetAudience: string;
  niches: string[];
  briefMarkdown: string;
  deliverables: Array<{ type: "REEL" | "SHORT" | "STORY" | "POST"; count: number }>;
  requiredTags: { mentions: string[]; hashtags: string[] };
  compensationType: CampaignRecord["compensationType"];
  payoutPerCreator: number;
  cpcRate?: number;
  maxBonusPerCreator?: number;
  barterDescription?: string;
  targetUrl: string;
  liveDurationDays: number;
  draftTurnaroundDays: number;
  applicationDeadline: string;
  slots: number;
  slotsFilled: number;
  applicantCount: number;
  budgetTotal: number;
  budgetCommitted: number;
  status: CampaignStatus;
  coverImage?: string;
  createdAt: string;
}

function mapBackendCampaign(doc: BackendCampaignDoc): CampaignRecord {
  return {
    id: doc._id || doc.id || doc.code,
    code: doc.code,
    title: doc.title,
    productCategory: doc.productCategory,
    targetAudience: doc.targetAudience,
    niches: doc.niches ?? [],
    briefMarkdown: doc.briefMarkdown,
    deliverables: doc.deliverables ?? [],
    requiredTags: doc.requiredTags ?? { mentions: [], hashtags: [] },
    compensationType: doc.compensationType,
    payoutPerCreatorPaise: doc.payoutPerCreator,
    cpcRatePaise: doc.cpcRate ?? 0,
    maxBonusPerCreatorPaise: doc.maxBonusPerCreator ?? 0,
    barterDescription: doc.barterDescription,
    targetUrl: doc.targetUrl,
    liveDurationDays: doc.liveDurationDays,
    draftTurnaroundDays: doc.draftTurnaroundDays,
    applicationDeadline: String(doc.applicationDeadline).slice(0, 10),
    slots: doc.slots,
    slotsFilled: doc.slotsFilled,
    applicantCount: doc.applicantCount,
    budgetTotalPaise: doc.budgetTotal,
    budgetCommittedPaise: doc.budgetCommitted,
    status: doc.status,
    coverImage: doc.coverImage,
    createdAt: String(doc.createdAt).slice(0, 10)
  };
}
import {
  Plus,
  Search,
  FolderKanban,
  Users,
  ArrowRight,
  Sparkles,
  Clock,
  Edit3,
  Rocket,
  Lock,
  X
} from "lucide-react";

const STATUS_TABS: Array<{ key: "ALL" | CampaignStatus; label: string }> = [
  { key: "ALL", label: "ALL" },
  { key: "DRAFT", label: "DRAFT" },
  { key: "OPEN", label: "OPEN" },
  { key: "ACTIVE", label: "ACTIVE" },
  { key: "COMPLETED", label: "COMPLETED" }
];

export default function BrandCampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(INITIAL_CAMPAIGNS);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiGet<{ items: BackendCampaignDoc[] }>("/api/v1/campaigns?limit=50");
        if (active && Array.isArray(res.items)) {
          setCampaigns(res.items.map(mapBackendCampaign));
          return;
        }
      } catch {
        // Fallback when previewing unauthenticated
      }

      const custom = getCustomCampaigns();
      if (active && custom.length > 0) {
        setCampaigns([
          ...custom,
          ...INITIAL_CAMPAIGNS.filter((base) => !custom.some((c) => c.id === base.id))
        ]);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);
  const [statusFilter, setStatusFilter] = useState<"ALL" | CampaignStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [portfolioHintOpen, setPortfolioHintOpen] = useState(false);
  const [portfolioHintDismissed, setPortfolioHintDismissed] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const handlePublishDraft = async (id: string) => {
    try {
      await apiPost(`/api/v1/campaigns/${encodeURIComponent(id)}/publish`);
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401 && err.status !== 404) {
        showToast(err.message);
        return;
      }
    }
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated: CampaignRecord = { ...c, status: "OPEN" };
        saveCustomCampaign(updated);
        return updated;
      })
    );
    showToast("Campaign published to Creator Marketplace (DRAFT → OPEN).");
  };

  const handleCloseApplications = async (id: string) => {
    try {
      await apiPost(`/api/v1/campaigns/${encodeURIComponent(id)}/close`);
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401 && err.status !== 404) {
        showToast(err.message);
        return;
      }
    }
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: "ACTIVE" } : c))
    );
    showToast("Applications closed. Campaign moved to ACTIVE monitoring.");
  };

  const filteredCampaigns = campaigns.filter((c) => {
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.productCategory.toLowerCase().includes(q) ||
      c.niches.some((n) => n.toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: CampaignStatus) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#173020] bg-[#E8F1EC] border border-[#173020]/30 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            [ACTIVE]
          </span>
        );
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#B8780E] bg-[#FFF4DD] border border-[#EAA023]/50 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            [OPEN · ACCEPTING]
          </span>
        );
      case "DRAFT":
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#453E3B] bg-[#FAF6EE] border border-[#1C1715]/30 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            [DRAFT]
          </span>
        );
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#FAF6EE] bg-[#173020] border border-[#1C1715] px-2.5 py-0.5 rounded-full whitespace-nowrap">
            [COMPLETED]
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-rose-700 bg-rose-50 border border-rose-300 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            [{status}]
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto -mt-2 sm:-mt-5">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#5E1015] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner + Fixed Hover Instruction Popup Above Card */}
      <div
        onMouseLeave={() => setPortfolioHintOpen(false)}
        className="relative pt-1"
      >
        {portfolioHintOpen && !portfolioHintDismissed && (
          <div className="absolute -top-3 left-0 z-20 max-w-full bg-[#5E1015] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-sm px-3.5 py-1.5 rounded-xl flex items-center gap-3 font-sans text-xs">
            <span>
              Track briefs, marketplace listings, escrow funds, and creator pipelines across your org
            </span>
            <button
              type="button"
              onClick={() => {
                setPortfolioHintDismissed(true);
                setPortfolioHintOpen(false);
              }}
              aria-label="Close helper message"
              className="p-0.5 rounded-md hover:bg-[#FAF6EE]/15 text-[#FAF6EE]/80 hover:text-[#FAF6EE] transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div
          onMouseEnter={() => {
            if (!portfolioHintDismissed) setPortfolioHintOpen(true);
          }}
          className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg hover:border-[#EAA023] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        >
          <div className="space-y-2 shrink-0">
            <div className="inline-flex items-center gap-2 bg-[#F8ECEE] border border-[#5E1015]/30 rounded-full px-3 py-0.5 text-[11px] font-mono font-bold text-[#5E1015] whitespace-nowrap">
              <FolderKanban className="w-3.5 h-3.5 shrink-0" />
              <span>[CAMPAIGN_REGISTRY] · {campaigns.length} TOTAL CAMPAIGNS</span>
            </div>
            <h2 className="font-instrument text-3xl sm:text-4xl lg:text-5xl tracking-tight text-[#1C1715] leading-tight whitespace-nowrap">
              Campaign Portfolio
            </h2>
          </div>

          <div className="flex flex-wrap items-center lg:justify-end gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, code, niche..."
                className="pl-9 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-xs font-mono text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015] w-60 xl:w-64"
              />
            </div>

            <Link
              href="/brand/campaigns/new"
              className="retro-btn inline-flex items-center gap-2 bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs uppercase px-5 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#0F2217] transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create Campaign</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-xl shadow-retro-sm font-mono text-xs">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.key === "ALL"
                ? campaigns.length
                : campaigns.filter((c) => c.status === tab.key).length;
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-all ${active
                    ? "bg-[#5E1015] text-[#FAF6EE]"
                    : "text-[#766E6A] hover:text-[#1C1715] hover:bg-[#FAF6EE]"
                  }`}
              >
                [{tab.label} ({count})]
              </button>
            );
          })}
        </div>
      </div>

      {/* Campaigns List */}
      {filteredCampaigns.length === 0 ? (
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-12 text-center shadow-retro space-y-4">
          <FolderKanban className="w-10 h-10 text-[#766E6A] mx-auto" />
          <h3 className="font-instrument text-3xl text-[#1C1715]">No matching campaigns</h3>
          <p className="text-xs font-sans text-[#766E6A] max-w-md mx-auto">
            Try clearing your search filter or launch a new escrow-backed creator campaign.
          </p>
          <Link
            href="/brand/campaigns/new"
            className="retro-btn inline-flex items-center gap-2 bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs px-5 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro"
          >
            <Plus className="w-4 h-4" />
            <span>New Campaign</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCampaigns.map((campaign) => {
            const budgetPct =
              campaign.budgetTotalPaise > 0
                ? Math.min(
                  100,
                  Math.round((campaign.budgetCommittedPaise / campaign.budgetTotalPaise) * 100)
                )
                : 0;
            const slotsPct =
              campaign.slots > 0 ? Math.round((campaign.slotsFilled / campaign.slots) * 100) : 0;

            return (
              <div
                key={campaign.id}
                className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro hover:border-[#EAA023] hover:shadow-retro-mustard transition-all space-y-5"
              >
                {/* Row Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <div className="w-full sm:w-36 h-24 rounded-xl overflow-hidden border-2 border-[#1C1715] bg-[#FAF6EE] shadow-retro-sm shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={campaign.coverImage || resolveCategoryCoverImage(campaign.productCategory)}
                        alt={campaign.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[#FAF6EE] bg-[#5E1015] px-2.5 py-0.5 rounded">
                          [{campaign.code}]
                        </span>
                        {getStatusBadge(campaign.status)}
                        <span className="text-[11px] font-mono text-[#766E6A] bg-[#FAF6EE] border border-[#1C1715]/20 px-2.5 py-0.5 rounded">
                          {campaign.compensationType}
                        </span>
                        <span className="text-[11px] font-mono text-[#766E6A]">
                          · {campaign.liveDurationDays}d verification window
                        </span>
                      </div>

                      <Link href={`/brand/campaigns/${campaign.id}`} className="block group">
                        <h3 className="font-instrument text-3xl sm:text-4xl text-[#1C1715] group-hover:text-[#5E1015] transition-colors tracking-tight">
                          {campaign.title}
                        </h3>
                      </Link>

                      <div className="text-xs text-[#453E3B] font-sans space-y-1">
                        <p className="font-medium text-[#766E6A]">{campaign.productCategory}</p>
                        <p>
                          Deliverables:{" "}
                          <span className="font-semibold text-[#1C1715]">
                            {campaign.deliverables.map((d) => `${d.count}x ${d.type}`).join(" + ")}
                          </span>
                        </p>
                        <p>
                          Payout:{" "}
                          <span className="font-mono font-bold text-[#173020]">
                            {formatINR(campaign.payoutPerCreatorPaise)}/creator
                          </span>
                          {campaign.cpcRatePaise > 0 && ` + ${formatINR(campaign.cpcRatePaise)}/click`}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Budget Summary Right */}
                  <div className="md:text-right shrink-0 bg-[#FAF6EE] md:bg-transparent p-3 md:p-0 rounded-xl border border-[#1C1715]/15 md:border-none">
                    <p className="text-[11px] font-mono text-[#766E6A] uppercase">
                      [BUDGET_COMMITTED / TOTAL]
                    </p>
                    <p className="font-newsreader font-semibold text-2xl sm:text-3xl text-[#142B1D] tabular-nums">
                      {formatINR(campaign.budgetCommittedPaise)}{" "}
                      <span className="text-base text-[#766E6A] font-normal">
                        / {formatINR(campaign.budgetTotalPaise)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Utilization & Counts Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#1C1715]/10">
                  {/* Budget Utilization */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-[#766E6A]">Budget Utilization</span>
                      <span className="font-bold text-[#1C1715]">{budgetPct}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#FAF6EE] border border-[#1C1715] overflow-hidden">
                      <div
                        className="h-full bg-[#173020] transition-all"
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Creator Slots */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-[#766E6A]">Creator Slots Filled</span>
                      <span className="font-bold text-[#1C1715]">
                        {campaign.slotsFilled} / {campaign.slots} ({slotsPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#FAF6EE] border border-[#1C1715] overflow-hidden">
                      <div
                        className="h-full bg-[#EAA023] transition-all"
                        style={{ width: `${slotsPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Pipeline Metrics */}
                  <div className="flex items-center justify-between bg-[#FAF6EE] px-3.5 py-2 rounded-xl border border-[#1C1715]/15 text-xs font-mono">
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-[#5E1015]" />
                      <span>
                        <strong className="text-[#1C1715]">{campaign.applicantCount}</strong> Applicants
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#766E6A]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Due {campaign.applicationDeadline}</span>
                    </div>
                  </div>
                </div>

                {/* Quick Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {campaign.niches.map((niche) => (
                      <span
                        key={niche}
                        className="text-[10px] font-mono font-bold text-[#453E3B] bg-[#FAF6EE] border border-[#1C1715]/20 px-2 py-0.5 rounded"
                      >
                        #{niche.replace(/\s+/g, "")}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {campaign.status === "DRAFT" && (
                      <>
                        <Link
                          href={`/brand/campaigns/new?edit=${campaign.id}`}
                          className="px-3.5 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-[#1C1715] font-mono font-bold text-xs hover:bg-[#FFFDF9] transition-all flex items-center gap-1.5 shadow-retro-sm"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Draft</span>
                        </Link>
                        <button
                          onClick={() => handlePublishDraft(campaign.id)}
                          className="px-3.5 py-2 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#0F2217] transition-all flex items-center gap-1.5 shadow-retro-sm"
                        >
                          <Rocket className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Publish</span>
                        </button>
                      </>
                    )}

                    {campaign.status === "OPEN" && (
                      <button
                        onClick={() => handleCloseApplications(campaign.id)}
                        className="px-3.5 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-[#5E1015] font-mono font-bold text-xs hover:bg-[#F8ECEE] transition-all flex items-center gap-1.5 shadow-retro-sm"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Close Applications</span>
                      </button>
                    )}

                    <Link
                      href={`/brand/campaigns/${campaign.id}`}
                      className="retro-btn px-4 py-2 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#490C10] transition-all flex items-center gap-1.5 shadow-retro-sm"
                    >
                      <span>Open Command Center</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
