"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import StyledSelect from "@/components/ui/StyledSelect";
import { apiGet } from "@/lib/apiClient";
import { resolveCategoryCoverImage } from "@/lib/brandMockData";
import {
  MARKETPLACE_CAMPAIGNS,
  MarketplaceCampaignRecord,
  CompensationType,
  formatINR,
  getAllMarketplaceCampaigns
} from "@/lib/creatorMockData";

interface BackendMarketplaceCampaign {
  id: string;
  code: string;
  brandName: string;
  title: string;
  productCategory: string;
  niches: string[];
  coverImage?: string;
  briefMarkdown: string;
  deliverables: Array<{ type: "REEL" | "SHORT" | "STORY" | "POST"; count: number }>;
  requiredTags: { mentions: string[]; hashtags: string[] };
  compensationType: CompensationType;
  payoutPerCreatorPaise: number;
  cpcRatePaise: number;
  maxBonusPerCreatorPaise: number;
  barterDescription?: string;
  targetUrl: string;
  liveDurationDays: number;
  draftTurnaroundDays: number;
  applicationDeadline: string;
  slotsTotal: number;
  slotsFilled: number;
  appliedByMe?: boolean;
}

function normalizeNicheLabel(niches: string[], category: string): MarketplaceCampaignRecord["niche"] {
  const joined = `${niches.join(" ")} ${category}`.toLowerCase();
  if (joined.includes("street") || joined.includes("apparel")) return "Streetwear";
  if (joined.includes("fit") || joined.includes("nutri")) return "Fitness";
  if (joined.includes("tech") || joined.includes("audio")) return "Tech";
  if (joined.includes("life") || joined.includes("coffee") || joined.includes("food")) return "Lifestyle";
  return "Skincare";
}

function mapMarketplaceRow(row: BackendMarketplaceCampaign): MarketplaceCampaignRecord {
  const deadlineDays = Math.max(
    1,
    Math.ceil((new Date(row.applicationDeadline).getTime() - Date.now()) / 86_400_000)
  );
  const bullets = row.briefMarkdown
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("-"))
    .map((l) => l.replace(/^-\s*/, ""));

  return {
    id: row.id,
    code: row.code,
    brandName: row.brandName,
    title: row.title,
    niche: normalizeNicheLabel(row.niches, row.productCategory),
    coverImage: row.coverImage || resolveCategoryCoverImage(row.productCategory),
    compensationType: row.compensationType,
    payoutPerCreatorPaise: row.payoutPerCreatorPaise,
    cpcRatePaise: row.cpcRatePaise ?? 0,
    maxBonusPerCreatorPaise: row.maxBonusPerCreatorPaise ?? 0,
    barterSummary: row.barterDescription,
    deliverables: row.deliverables.map((d) => ({
      type: d.type,
      count: d.count,
      durationNote: "High-retention vertical deliverable"
    })),
    escrowVerified: true,
    liveDurationDays: row.liveDurationDays,
    draftTurnaroundDays: row.draftTurnaroundDays,
    deadlineDays,
    deadlineLabel: `${deadlineDays} days left`,
    slotsTotal: row.slotsTotal,
    slotsFilled: row.slotsFilled,
    appliedInitially: Boolean(row.appliedByMe),
    requiredMentions: row.requiredTags?.mentions ?? [],
    requiredHashtags: row.requiredTags?.hashtags ?? ["#ad"],
    briefSections: {
      overview: row.briefMarkdown.split("\n").find((l) => l.trim() && !l.startsWith("#")) || row.briefMarkdown,
      hookRequirements: bullets.length > 0 ? bullets : [row.briefMarkdown],
      complianceRules: [
        `Maintain public visibility for all ${row.liveDurationDays} verification days`,
        "Include #ad disclosure clearly in post caption"
      ]
    },
    targetUrl: row.targetUrl
  };
}
import {
  Search,
  Clock,
  ArrowRight,
  Sparkles,
  Tag,
  CheckCircle2,
  SlidersHorizontal
} from "lucide-react";

type NicheFilter = "ALL" | "Skincare" | "Streetwear" | "Fitness" | "Lifestyle" | "Tech";
type CompFilter = "ALL" | CompensationType;
type DeadlineFilter = "ALL" | "URGENT_5D" | "THIS_WEEK";

const NICHE_OPTIONS: Array<{ value: NicheFilter; label: string; imageSrc: string }> = [
  { value: "ALL", label: "All Niches", imageSrc: "/images/niches/all-niches.jpg" },
  { value: "Skincare", label: "Skincare", imageSrc: "/images/niches/skincare.jpg" },
  { value: "Lifestyle", label: "Lifestyle", imageSrc: "/images/niches/lifestyle.jpg" },
  { value: "Fitness", label: "Fitness", imageSrc: "/images/niches/fitness.jpg" },
  { value: "Streetwear", label: "Streetwear", imageSrc: "/images/niches/streetwear.jpg" },
  { value: "Tech", label: "Tech", imageSrc: "/images/niches/tech.jpg" }
];

export default function CreatorMarketplacePage() {
  const [campaigns, setCampaigns] = useState<MarketplaceCampaignRecord[]>(MARKETPLACE_CAMPAIGNS);
  const [query, setQuery] = useState("");
  const [niche, setNiche] = useState<NicheFilter>("ALL");
  const [compFilter, setCompFilter] = useState<CompFilter>("ALL");
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>("ALL");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiGet<{ items: BackendMarketplaceCampaign[] }>(
          "/api/v1/marketplace/campaigns?limit=50"
        );
        if (active && Array.isArray(res.items)) {
          setCampaigns(res.items.map(mapMarketplaceRow));
          return;
        }
      } catch {
        // Fallback when unauthenticated
      }
      if (active) {
        setCampaigns(getAllMarketplaceCampaigns());
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = campaigns.filter((cmp) => {
    const q = query.trim().toLowerCase();
    const matchesSearch =
      !q ||
      cmp.title.toLowerCase().includes(q) ||
      cmp.brandName.toLowerCase().includes(q) ||
      cmp.niche.toLowerCase().includes(q);
    const matchesNiche = niche === "ALL" || cmp.niche === niche;
    const matchesComp = compFilter === "ALL" || cmp.compensationType === compFilter;
    const matchesDeadline =
      deadlineFilter === "ALL" ||
      (deadlineFilter === "URGENT_5D" && cmp.deadlineDays <= 5) ||
      (deadlineFilter === "THIS_WEEK" && cmp.deadlineDays <= 7);
    return matchesSearch && matchesNiche && matchesComp && matchesDeadline;
  });

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      {/* Search & Niche Filters Card (Toy Clay) */}
      <div className="clay-card p-5 sm:p-6 space-y-4">
        {/* Row 1: Elongated Search Bar + Payout/Deadline Dropdowns */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#766E6A] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand, product, niche..."
              className="clay-input w-full pl-11 pr-4 py-3 font-sans text-xs sm:text-sm text-[#1C1715] placeholder:text-[#766E6A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px] shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#766E6A]" />
            <StyledSelect
              ariaLabel="Filter by compensation type"
              variant="clay"
              value={compFilter}
              onChange={(val) => setCompFilter(val as CompFilter)}
              className="min-w-[185px]"
              options={[
                { value: "ALL", label: "Payout: All Types" },
                { value: "FIXED", label: "Fixed Fee Only" },
                { value: "AFFILIATE_CPC", label: "Fixed + Click Bonus" },
                { value: "BARTER_CASH", label: "Hamper + Cash" }
              ]}
            />

            <StyledSelect
              ariaLabel="Filter by deadline"
              variant="clay"
              align="right"
              value={deadlineFilter}
              onChange={(val) => setDeadlineFilter(val as DeadlineFilter)}
              className="min-w-[175px]"
              options={[
                { value: "ALL", label: "Deadline: Any" },
                { value: "URGENT_5D", label: "Urgent (≤ 5 days)" },
                { value: "THIS_WEEK", label: "Within 7 days" }
              ]}
            />
          </div>
        </div>

        {/* Row 2: All Niches Directly Below Search Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#E2D8C7]">
          {NICHE_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setNiche(item.value)}
              className={`clay-btn pl-1.5 pr-4 py-1.5 font-spaceGrotesk text-xs font-bold inline-flex items-center gap-2 ${
                niche === item.value ? "clay-btn-sunny" : "clay-btn-white"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageSrc}
                alt={item.label}
                className="w-6 h-6 rounded-full object-cover shadow-[0_2px_6px_rgba(43,35,61,0.18)] shrink-0 bg-[#FFFDF9]"
              />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Campaign Cards Grid */}
      <div className="space-y-4">
        <CreatorSectionHeading title={`Open Briefs (${filtered.length})`} />

        {filtered.length === 0 ? (
          <div className="clay-card p-10 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-[#EAA023] mx-auto" />
            <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">No matching briefs</h4>
            <p className="text-xs font-jetbrains text-[#766E6A]">
              Reset filters or try another niche keyword.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setNiche("ALL");
                setCompFilter("ALL");
                setDeadlineFilter("ALL");
              }}
              className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-5 py-2.5"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filtered.map((cmp) => {
              const slotsLeft = cmp.slotsTotal - cmp.slotsFilled;
              return (
                <div
                  key={cmp.id}
                  className="clay-card p-5 sm:p-6 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-1"
                >
                  <div className="space-y-3.5">
                    {/* Product / Category Visual Cover inside Clay Frame */}
                    <div className="relative h-44 w-full rounded-[22px] overflow-hidden clay-well p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cmp.coverImage}
                        alt={cmp.title}
                        className="w-full h-full object-cover rounded-[16px]"
                      />
                      <div className="absolute top-3.5 left-3.5 flex flex-wrap items-center gap-1.5 font-jetbrains text-[10px]">
                        <span className="px-3 py-1 rounded-full clay-btn-plum font-bold">
                          {cmp.brandName}
                        </span>
                        <span className="px-3 py-1 rounded-full clay-pill bg-[#E8F1EC] text-[#173020] font-bold">
                          {cmp.niche}
                        </span>
                      </div>
                      <span className="absolute top-3.5 right-3.5 px-3 py-1 rounded-full clay-btn-sunny font-jetbrains text-[10px] font-bold">
                        {cmp.compensationType.replace(/_/g, " ")}
                      </span>
                    </div>

                    {cmp.appliedInitially && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-jetbrains font-bold text-[#173020] clay-pill bg-[#E8F1EC] px-3 py-1">
                          <CheckCircle2 className="w-3 h-3" />
                          ACTIVE COLLAB
                        </span>
                      </div>
                    )}

                    <div>
                      <h4 className="font-bricolage font-extrabold text-xl sm:text-2xl text-[#1C1715] tracking-tight">
                        {cmp.title}
                      </h4>
                      <p className="text-xs font-sans text-[#453E3B] mt-1 line-clamp-2 leading-relaxed">
                        {cmp.briefSections.overview}
                      </p>
                    </div>

                    {/* Payout + Slots Clay Well */}
                    <div className="grid grid-cols-2 gap-3 clay-well p-4">
                      <div>
                        <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">
                          Creator Payout
                        </span>
                        <div className="font-syne font-black text-lg sm:text-xl text-[#1C1715] tabular-nums">
                          {formatINR(cmp.payoutPerCreatorPaise)}
                        </div>
                        <span className="text-[10px] font-jetbrains font-bold text-[#173020]">
                          {cmp.cpcRatePaise > 0
                            ? `+ ₹${cmp.cpcRatePaise / 100}/click (up to ${formatINR(cmp.maxBonusPerCreatorPaise)})`
                            : cmp.barterSummary
                            ? "+ Capsule hamper"
                            : `Fixed · ${cmp.liveDurationDays}-Day Audit`}
                        </span>
                      </div>

                      <div className="text-right flex flex-col justify-between">
                        <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">
                          Availability
                        </span>
                        <span className="font-jetbrains font-bold text-xs text-[#881A20]">
                          {slotsLeft} of {cmp.slotsTotal} slots open
                        </span>
                        <span className="inline-flex items-center justify-end gap-1 text-[10px] font-jetbrains text-[#766E6A]">
                          <Clock className="w-3 h-3 text-[#EAA023]" />
                          {cmp.deadlineLabel}
                        </span>
                      </div>
                    </div>

                    {/* Deliverables Tags */}
                    <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[10px]">
                      <Tag className="w-3 h-3 text-[#766E6A]" />
                      {cmp.deliverables.map((d, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-full clay-pill bg-[#FFFDF9] font-bold text-[#1C1715]"
                        >
                          {d.count}x {d.type}
                        </span>
                      ))}
                      <span className="px-2.5 py-1 rounded-full clay-pill bg-[#F9ECEC] text-[#881A20] font-bold">
                        {cmp.liveDurationDays}d Watchdog Lock
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E2D8C7]">
                    <span className="text-[11px] font-jetbrains text-[#766E6A]">
                      Code: <strong className="text-[#1C1715]">{cmp.code}</strong>
                    </span>
                    <Link
                      href={`/creator/campaigns/${cmp.id}`}
                      className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-4 py-2.5 flex items-center gap-1.5"
                    >
                      <span>View Brief &amp; Apply</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
