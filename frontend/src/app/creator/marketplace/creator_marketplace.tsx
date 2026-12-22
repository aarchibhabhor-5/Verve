"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import {
  MARKETPLACE_CAMPAIGNS,
  MarketplaceCampaignRecord,
  CompensationType,
  formatINR,
  getAllMarketplaceCampaigns
} from "@/lib/creatorMockData";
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
    setCampaigns(getAllMarketplaceCampaigns());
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
      {/* Search & Niche Filters Card */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro-lg space-y-4">
        {/* Row 1: Elongated Search Bar + Payout/Deadline Dropdowns */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#766E6A] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand, product, niche..."
              className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] font-sans text-xs sm:text-sm text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px] shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#766E6A]" />
            <select
              aria-label="Filter by compensation type"
              value={compFilter}
              onChange={(e) => setCompFilter(e.target.value as CompFilter)}
              className="px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715]/30 text-[#1C1715] font-bold focus:outline-none focus:border-[#1C1715]"
            >
              <option value="ALL">Payout: All Types</option>
              <option value="FIXED">Fixed Fee Only</option>
              <option value="AFFILIATE_CPC">Fixed + Click Bonus</option>
              <option value="BARTER_CASH">Hamper + Cash</option>
            </select>

            <select
              aria-label="Filter by deadline"
              value={deadlineFilter}
              onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
              className="px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715]/30 text-[#1C1715] font-bold focus:outline-none focus:border-[#1C1715]"
            >
              <option value="ALL">Deadline: Any</option>
              <option value="URGENT_5D">Urgent (≤ 5 days)</option>
              <option value="THIS_WEEK">Within 7 days</option>
            </select>
          </div>
        </div>

        {/* Row 2: All Niches Directly Below Search Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t-2 border-[#1C1715]/15">
          {NICHE_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setNiche(item.value)}
              className={`pl-1.5 pr-3.5 py-1 rounded-full font-spaceGrotesk text-xs font-bold border-2 transition-all inline-flex items-center gap-2 ${
                niche === item.value
                  ? "bg-[#EAA023] text-[#1C1715] border-[#1C1715] shadow-retro-sm"
                  : "bg-[#FAF6EE] text-[#1C1715] border-[#1C1715]/25 hover:border-[#1C1715]"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageSrc}
                alt={item.label}
                className="w-6 h-6 rounded-full object-cover border border-[#1C1715]/40 shrink-0 bg-[#FFFDF9]"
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
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-10 text-center shadow-retro space-y-3">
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
              className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filtered.map((cmp) => {
              const slotsLeft = cmp.slotsTotal - cmp.slotsFilled;
              return (
                <div
                  key={cmp.id}
                  className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro hover:border-[#EAA023] transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    {/* Product / Category Visual Cover */}
                    <div className="relative h-44 w-full rounded-xl overflow-hidden border-2 border-[#1C1715] bg-[#FAF6EE]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cmp.coverImage}
                        alt={cmp.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 font-jetbrains text-[10px]">
                        <span className="px-2.5 py-0.5 rounded bg-[#1C1715] text-[#FAF6EE] font-bold shadow-retro-sm">
                          {cmp.brandName}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E8F1EC] text-[#173020] border border-[#173020]/30 font-bold shadow-retro-sm">
                          {cmp.niche}
                        </span>
                      </div>
                      <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#FFF4DD] text-[#B8780E] border border-[#EAA023] font-jetbrains text-[10px] font-bold shadow-retro-sm">
                        [{cmp.compensationType}]
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {cmp.appliedInitially && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-jetbrains font-bold text-[#173020] bg-[#E8F1EC] px-2 py-0.5 rounded-full border border-[#173020]/30">
                          <CheckCircle2 className="w-3 h-3" />
                          ACTIVE COLLAB
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="font-bricolage font-extrabold text-xl sm:text-2xl text-[#1C1715] tracking-tight">
                        {cmp.title}
                      </h4>
                      <p className="text-xs font-sans text-[#453E3B] mt-1 line-clamp-2 leading-relaxed">
                        {cmp.briefSections.overview}
                      </p>
                    </div>

                    {/* Payout + Slots Strip */}
                    <div className="grid grid-cols-2 gap-3 bg-[#FAF6EE] p-3.5 rounded-xl border border-[#1C1715]/20">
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
                    <div className="flex flex-wrap items-center gap-1.5 font-jetbrains text-[10px]">
                      <Tag className="w-3 h-3 text-[#766E6A]" />
                      {cmp.deliverables.map((d, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded bg-[#FAF6EE] border border-[#1C1715]/25 font-bold text-[#1C1715]"
                        >
                          {d.count}x {d.type}
                        </span>
                      ))}
                      <span className="px-2 py-0.5 rounded bg-[#F9ECEC] text-[#881A20] border border-[#881A20]/30 font-bold">
                        {cmp.liveDurationDays}d Watchdog Lock
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#1C1715]/15">
                    <span className="text-[11px] font-jetbrains text-[#766E6A]">
                      Code: <strong className="text-[#1C1715]">{cmp.code}</strong>
                    </span>
                    <Link
                      href={`/creator/campaigns/${cmp.id}`}
                      className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] flex items-center gap-1.5"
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
