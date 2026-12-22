"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import {
  INITIAL_CREATOR_PROFILE,
  MARKETPLACE_CAMPAIGNS,
  MarketplaceCampaignRecord,
  formatINR,
  getAllMarketplaceCampaigns
} from "@/lib/creatorMockData";
import {
  ArrowLeft,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  ExternalLink,
  Send,
  SlidersHorizontal
} from "lucide-react";

const CONTENT_FORMATS = [
  "Daylight Routine & Hook",
  "ASMR / Aesthetic B-Roll",
  "Honest Product Review",
  "Unboxing + First Impressions"
];

const PUBLISH_WINDOWS = [
  "Within 24h of Draft Approval",
  "Within 48h of Draft Approval",
  "This Weekend (Sat–Sun)",
  "Next Week"
];

export default function CreatorCampaignDetailPage() {
  const params = useParams();
  const rawSlug = params?.slug;
  const campaignId = Array.isArray(rawSlug) ? rawSlug[1] : undefined;

  const [campaign, setCampaign] = useState<MarketplaceCampaignRecord>(
    () => MARKETPLACE_CAMPAIGNS.find((c) => c.id === campaignId) || MARKETPLACE_CAMPAIGNS[0]
  );

  useEffect(() => {
    const matched = getAllMarketplaceCampaigns().find((c) => c.id === campaignId);
    if (matched) setCampaign(matched);
  }, [campaignId]);

  const [appliedState, setAppliedState] = useState(false);
  const [pitchText, setPitchText] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState(
    `${INITIAL_CREATOR_PROFILE.handles[0].platform} (${INITIAL_CREATOR_PROFILE.handles[0].handle} · ${INITIAL_CREATOR_PROFILE.handles[0].followers})`
  );
  const [contentFormat, setContentFormat] = useState(CONTENT_FORMATS[0]);
  const [deliveryDays, setDeliveryDays] = useState(String(campaign.draftTurnaroundDays));
  const [shippingOption, setShippingOption] = useState<"NEED_PRODUCT" | "HAVE_PRODUCT">(
    "NEED_PRODUCT"
  );
  const [ratePreference, setRatePreference] = useState<"ACCEPT_OFFER" | "COUNTER_QUOTE">(
    "ACCEPT_OFFER"
  );
  const [counterQuoteInr, setCounterQuoteInr] = useState("");
  const [portfolioRef, setPortfolioRef] = useState(
    INITIAL_CREATOR_PROFILE.portfolio[0]?.title || ""
  );
  const [publishWindow, setPublishWindow] = useState(PUBLISH_WINDOWS[1]);
  const [usageRightsOk, setUsageRightsOk] = useState(true);
  const [complianceOk, setComplianceOk] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  const handleCopy = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedTag(val);
    setTimeout(() => setCopiedTag(null), 1500);
  };

  const scrollToApply = () => {
    const el = document.getElementById("creator-apply-section");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      document.getElementById("creator-pitch-input")?.focus();
    }, 350);
  };

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pitchText.trim().length < 10) {
      setFormError("Please write a short pitch (at least 10 characters) for the brand before applying.");
      return;
    }
    if (!complianceOk) {
      setFormError("Please confirm mandatory #ad compliance and live-post duration lock.");
      return;
    }
    if (ratePreference === "COUNTER_QUOTE" && (!counterQuoteInr.trim() || Number(counterQuoteInr) <= 0)) {
      setFormError("Enter a valid custom counter-quote amount in INR.");
      return;
    }
    setFormError(null);
    setAppliedState(true);
  };

  const estTotalGross = campaign.payoutPerCreatorPaise + campaign.maxBonusPerCreatorPaise;
  const estNetPostTds = Math.round(campaign.payoutPerCreatorPaise * 0.9);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Back Link */}
      <div className="flex items-center justify-between">
        <Link
          href="/creator/marketplace"
          className="inline-flex items-center gap-2 text-xs font-jetbrains font-bold text-[#1C1715] hover:text-[#881A20] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Campaign Marketplace</span>
        </Link>
        <span className="font-jetbrains text-[11px] text-[#766E6A]">
          Brief ID: <strong className="text-[#1C1715]">{campaign.code}</strong>
        </span>
      </div>

      {/* Hero Brief Header */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="flex flex-col sm:flex-row gap-5 items-start">
            <div className="w-full sm:w-44 h-32 rounded-xl overflow-hidden border-2 border-[#1C1715] shadow-retro-sm bg-[#FAF6EE] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={campaign.coverImage}
                alt={campaign.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                <span className="px-2.5 py-0.5 rounded bg-[#1C1715] text-[#FAF6EE] font-bold">
                  {campaign.brandName}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4DD] border border-[#EAA023] text-[#B8780E] font-bold">
                  {campaign.niche}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F1EC] text-[#173020] border border-[#173020]/30 font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  ESCROW VERIFIED
                </span>
              </div>

              <h2 className="font-bricolage font-extrabold text-2xl sm:text-4xl text-[#1C1715] tracking-tight">
                {campaign.title}
              </h2>
              <p className="text-xs sm:text-sm font-sans text-[#453E3B] max-w-2xl leading-relaxed">
                {campaign.briefSections.overview}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex flex-col sm:items-end gap-2">
            {appliedState ? (
              <div className="px-4 py-3 rounded-xl bg-[#E8F1EC] border-2 border-[#173020] text-[#173020] font-spaceGrotesk text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Applied · Pitch Under Brand Review</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={scrollToApply}
                className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-6 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#6E1318] flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#EAA023]" />
                <span>Write Pitch &amp; Apply ↓</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] font-jetbrains text-[#881A20] font-bold">
              <Clock className="w-3.5 h-3.5" />
              {campaign.slotsTotal - campaign.slotsFilled} of {campaign.slotsTotal} slots remaining ·{" "}
              {campaign.deadlineLabel}
            </span>
          </div>
        </div>

        {/* Terms Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t-2 border-[#1C1715]/15">
          <div className="bg-[#FAF6EE] p-3.5 rounded-xl border border-[#1C1715]/20">
            <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">Base Payout</span>
            <p className="font-syne font-black text-xl text-[#1C1715] tabular-nums">
              {formatINR(campaign.payoutPerCreatorPaise)}
            </p>
            <span className="text-[10px] font-jetbrains text-[#173020]">
              Est. Net (10% TDS): {formatINR(estNetPostTds)}
            </span>
          </div>

          <div className="bg-[#FAF6EE] p-3.5 rounded-xl border border-[#1C1715]/20">
            <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">
              Performance Bonus
            </span>
            <p className="font-syne font-black text-xl text-[#173020] tabular-nums">
              {campaign.cpcRatePaise > 0
                ? `₹${campaign.cpcRatePaise / 100}/click`
                : campaign.barterSummary
                ? "Hamper + Cash"
                : "Fixed Fee"}
            </p>
            <span className="text-[10px] font-jetbrains text-[#766E6A]">
              Max Potential: {formatINR(estTotalGross)}
            </span>
          </div>

          <div className="bg-[#FAF6EE] p-3.5 rounded-xl border border-[#1C1715]/20">
            <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">
              Live Audit Lock
            </span>
            <p className="font-syne font-black text-xl text-[#1C1715]">
              {campaign.liveDurationDays} Days
            </p>
            <span className="text-[10px] font-jetbrains text-[#766E6A]">
              Daily public URL checks
            </span>
          </div>

          <div className="bg-[#FFF9F9] p-3.5 rounded-xl border border-[#881A20]/30">
            <span className="text-[10px] font-jetbrains uppercase text-[#881A20]">
              Draft Turnaround
            </span>
            <p className="font-syne font-black text-xl text-[#881A20]">
              {campaign.draftTurnaroundDays} Days
            </p>
            <span className="text-[10px] font-jetbrains text-[#766E6A]">
              From deal acceptance
            </span>
          </div>
        </div>
      </div>

      {/* Brief Content Grid */}
      <div className="space-y-4">
        <CreatorSectionHeading title="Brief & Requirements" />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Cols */}
          <div className="lg:col-span-2 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-6">
            <div className="space-y-3">
              <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                Creative Hook &amp; Talking Points
              </h4>
              <ul className="space-y-2.5">
                {campaign.briefSections.hookRequirements.map((req, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/15 text-xs sm:text-sm font-sans text-[#1C1715]"
                  >
                    <span className="px-2 py-0.5 rounded bg-[#173020] text-[#FAF6EE] font-jetbrains font-bold text-[10px] shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#1C1715]/15">
              <h4 className="font-bricolage font-bold text-xl text-[#881A20]">
                Mandatory Compliance Rules
              </h4>
              <ul className="space-y-2">
                {campaign.briefSections.complianceRules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs sm:text-sm font-sans text-[#453E3B]"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#173020] shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right 1 Col */}
          <div className="space-y-5">
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro space-y-3">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">Deliverables</h4>
              <div className="space-y-2">
                {campaign.deliverables.map((d, idx) => (
                  <div
                    key={idx}
                    className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/20 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-jetbrains font-bold text-xs text-[#1C1715]">
                        {d.count}x {d.type}
                      </span>
                      <p className="text-[11px] font-sans text-[#766E6A]">{d.durationNote}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro space-y-3">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">
                Required Mentions &amp; Tags
              </h4>
              <div className="flex flex-wrap gap-2">
                {[...campaign.requiredMentions, ...campaign.requiredHashtags].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleCopy(tag)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#1C1715]/25 text-xs font-jetbrains font-bold text-[#1C1715] hover:border-[#1C1715]"
                  >
                    <span>{tag}</span>
                    {copiedTag === tag ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3 text-[#766E6A]" />
                    )}
                  </button>
                ))}
              </div>
              <a
                href={campaign.targetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-jetbrains font-bold text-[#881A20] hover:underline pt-1"
              >
                <span>Product Landing Page</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Application Specifications & Pitch Box */}
      <div id="creator-apply-section" className="space-y-4 pt-2">
        <CreatorSectionHeading title="Apply & Pitch to Brand" />

        {appliedState ? (
          <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-jetbrains text-xs font-bold text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>[APPLICATION_SUBMITTED] · ESCROW RESERVED PENDING ACCEPTANCE</span>
              </div>
              <button
                type="button"
                onClick={() => setAppliedState(false)}
                className="px-3 py-1.5 rounded-lg bg-[#244731] border border-[#FAF6EE]/30 text-[11px] font-jetbrains font-bold text-[#FAF6EE] hover:bg-[#2E593E] self-start sm:self-auto"
              >
                Edit / Update Pitch
              </button>
            </div>

            <div className="bg-[#0F2217] border border-[#FAF6EE]/15 rounded-xl p-4 space-y-1">
              <span className="font-jetbrains text-[10px] uppercase text-emerald-300">
                Your Pitch to {campaign.brandName}
              </span>
              <p className="text-xs sm:text-sm font-sans text-[#FAF6EE] leading-relaxed">
                &ldquo;{pitchText}&rdquo;
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 font-jetbrains text-[11px]">
              <div className="bg-[#244731] px-3 py-2 rounded-lg">
                <span className="block text-[10px] text-[#FAF6EE]/70">CHANNEL</span>
                <span className="font-bold">{selectedPlatform}</span>
              </div>
              <div className="bg-[#244731] px-3 py-2 rounded-lg">
                <span className="block text-[10px] text-[#FAF6EE]/70">CREATIVE FORMAT</span>
                <span className="font-bold">{contentFormat}</span>
              </div>
              <div className="bg-[#244731] px-3 py-2 rounded-lg">
                <span className="block text-[10px] text-[#FAF6EE]/70">DRAFT TURNAROUND</span>
                <span className="font-bold">
                  {deliveryDays} Days · {publishWindow}
                </span>
              </div>
              <div className="bg-[#244731] px-3 py-2 rounded-lg">
                <span className="block text-[10px] text-[#FAF6EE]/70">RATE &amp; SAMPLE</span>
                <span className="font-bold">
                  {ratePreference === "ACCEPT_OFFER"
                    ? "Escrow Offer Accepted"
                    : `Quote: ₹${counterQuoteInr}`}
                  {" · "}
                  {shippingOption === "NEED_PRODUCT" ? "Ship Sample" : "Own Product"}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleApplySubmit}
            className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b-2 border-[#1C1715]/15">
              <div>
                <span className="inline-flex items-center gap-1.5 font-jetbrains text-[11px] font-bold text-[#881A20]">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>[CREATOR_APPLICATION_SPECS] · {campaign.code}</span>
                </span>
                <h4 className="font-bricolage font-extrabold text-2xl text-[#1C1715] mt-0.5">
                  Application Details &amp; Pitch for {campaign.brandName}
                </h4>
              </div>
              <span className="font-jetbrains text-[11px] text-[#766E6A]">
                Brand reviews specifications + pitch before locking escrow
              </span>
            </div>

            {formError && (
              <div className="bg-[#F9ECEC] border-2 border-[#881A20] rounded-xl px-4 py-2.5 font-jetbrains text-xs font-bold text-[#881A20]">
                {formError}
              </div>
            )}

            {/* Creator Specification Options */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="spec-platform"
                  className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
                >
                  Primary Channel &amp; Handle
                </label>
                <select
                  id="spec-platform"
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans font-bold text-[#1C1715]"
                >
                  {INITIAL_CREATOR_PROFILE.handles.map((h) => {
                    const label = `${h.platform} (${h.handle} · ${h.followers})`;
                    return (
                      <option key={h.platform} value={label}>
                        {label}
                      </option>
                    );
                  })}
                  <option value="Cross-Post (YouTube + Instagram)">
                    Cross-Post (YouTube + Instagram)
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="spec-format"
                  className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
                >
                  Proposed Content Angle
                </label>
                <select
                  id="spec-format"
                  value={contentFormat}
                  onChange={(e) => setContentFormat(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans font-bold text-[#1C1715]"
                >
                  {CONTENT_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="spec-turnaround"
                  className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
                >
                  Draft v1 Turnaround (Max {campaign.draftTurnaroundDays}d)
                </label>
                <select
                  id="spec-turnaround"
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-jetbrains font-bold text-[#1C1715]"
                >
                  {Array.from({ length: campaign.draftTurnaroundDays }, (_, i) => i + 1).map(
                    (d) => (
                      <option key={d} value={String(d)}>
                        {d} {d === 1 ? "Day" : "Days"} from acceptance
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="spec-publish"
                  className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
                >
                  Estimated Publish Window
                </label>
                <select
                  id="spec-publish"
                  value={publishWindow}
                  onChange={(e) => setPublishWindow(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans font-bold text-[#1C1715]"
                >
                  {PUBLISH_WINDOWS.map((win) => (
                    <option key={win} value={win}>
                      {win}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="spec-portfolio"
                  className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
                >
                  Featured Sample Clip
                </label>
                <select
                  id="spec-portfolio"
                  value={portfolioRef}
                  onChange={(e) => setPortfolioRef(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans font-bold text-[#1C1715]"
                >
                  {INITIAL_CREATOR_PROFILE.portfolio.map((clip) => (
                    <option key={clip.id} value={clip.title}>
                      {clip.title} ({clip.views})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                  Product Sample Logistics
                </span>
                <div className="grid grid-cols-2 gap-2 font-jetbrains text-[11px]">
                  <button
                    type="button"
                    onClick={() => setShippingOption("NEED_PRODUCT")}
                    className={`py-2.5 px-2.5 rounded-xl border-2 font-bold ${
                      shippingOption === "NEED_PRODUCT"
                        ? "bg-[#173020] text-[#FAF6EE] border-[#1C1715]"
                        : "bg-[#FAF6EE] text-[#453E3B] border-[#1C1715]/25"
                    }`}
                  >
                    Ship Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setShippingOption("HAVE_PRODUCT")}
                    className={`py-2.5 px-2.5 rounded-xl border-2 font-bold ${
                      shippingOption === "HAVE_PRODUCT"
                        ? "bg-[#173020] text-[#FAF6EE] border-[#1C1715]"
                        : "bg-[#FAF6EE] text-[#453E3B] border-[#1C1715]/25"
                    }`}
                  >
                    Have Product
                  </button>
                </div>
              </div>
            </div>

            {/* Compensation Quote + Attestations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715]/20">
              <div className="space-y-2">
                <span className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                  Compensation Preference
                </span>
                <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRatePreference("ACCEPT_OFFER")}
                    className={`px-3 py-1.5 rounded-lg border-2 font-bold ${
                      ratePreference === "ACCEPT_OFFER"
                        ? "bg-[#EAA023] text-[#1C1715] border-[#1C1715]"
                        : "bg-[#FFFDF9] text-[#453E3B] border-[#1C1715]/25"
                    }`}
                  >
                    Accept Listed ({formatINR(campaign.payoutPerCreatorPaise)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRatePreference("COUNTER_QUOTE")}
                    className={`px-3 py-1.5 rounded-lg border-2 font-bold ${
                      ratePreference === "COUNTER_QUOTE"
                        ? "bg-[#EAA023] text-[#1C1715] border-[#1C1715]"
                        : "bg-[#FFFDF9] text-[#453E3B] border-[#1C1715]/25"
                    }`}
                  >
                    Custom Quote (₹)
                  </button>
                  {ratePreference === "COUNTER_QUOTE" && (
                    <input
                      type="number"
                      min={1000}
                      placeholder="e.g. 18000"
                      value={counterQuoteInr}
                      onChange={(e) => setCounterQuoteInr(e.target.value)}
                      className="w-32 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border-2 border-[#1C1715] text-xs font-jetbrains font-bold"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-2 text-xs font-sans text-[#1C1715]">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usageRightsOk}
                    onChange={(e) => setUsageRightsOk(e.target.checked)}
                    className="mt-0.5 accent-[#173020]"
                  />
                  <span>Include 30-day organic brand repost &amp; whitelisting permission</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={complianceOk}
                    onChange={(e) => setComplianceOk(e.target.checked)}
                    className="mt-0.5 accent-[#173020]"
                  />
                  <span>
                    Confirm mandatory <strong className="font-jetbrains">#ad</strong> disclosure &amp;{" "}
                    <strong className="font-jetbrains">{campaign.liveDurationDays}-day</strong> public post lock
                  </span>
                </label>
              </div>
            </div>

            {/* Pitch Textbox + Adjacent Apply Button */}
            <div className="space-y-2 pt-2">
              <label
                htmlFor="creator-pitch-input"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
              >
                Enter Your Pitch for {campaign.brandName}
              </label>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch">
                <textarea
                  id="creator-pitch-input"
                  rows={3}
                  required
                  value={pitchText}
                  onChange={(e) => setPitchText(e.target.value)}
                  placeholder={`Tell ${campaign.brandName} your creative hook, shooting style, and why your audience is a strong fit for ${campaign.title}...`}
                  className="flex-1 p-3.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs sm:text-sm font-sans text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
                />

                <button
                  type="submit"
                  className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-sm px-7 py-4 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#6E1318] flex items-center justify-center gap-2 shrink-0 sm:min-w-[180px]"
                >
                  <Send className="w-4 h-4 text-[#EAA023]" />
                  <span>Apply Now</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
