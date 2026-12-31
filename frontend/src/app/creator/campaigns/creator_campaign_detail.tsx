"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import { apiGet, apiPost, ApiError } from "@/lib/apiClient";
import { resolveCategoryCoverImage } from "@/lib/brandMockData";
import {
  INITIAL_CREATOR_PROFILE,
  MARKETPLACE_CAMPAIGNS,
  MarketplaceCampaignRecord,
  formatINR,
  getAllMarketplaceCampaigns,
  getAppliedCampaignIds,
  markCampaignApplied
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
    let active = true;
    async function loadBrief() {
      if (campaignId && /^[a-f0-9]{24}$/i.test(campaignId)) {
        try {
          const res = await apiGet<{
            campaign: {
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
              compensationType: MarketplaceCampaignRecord["compensationType"];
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
            };
          }>(`/api/v1/marketplace/campaigns/${encodeURIComponent(campaignId)}`);
          if (!active) return;
          const c = res.campaign;
          const deadlineDays = Math.max(
            1,
            Math.ceil((new Date(c.applicationDeadline).getTime() - Date.now()) / 86_400_000)
          );
          const bullets = c.briefMarkdown
            .split("\n")
            .map((l) => l.trim())
            .filter((l) => l.startsWith("-"))
            .map((l) => l.replace(/^-\s*/, ""));
          setCampaign({
            id: c.id,
            code: c.code,
            brandName: c.brandName,
            title: c.title,
            niche: "Skincare",
            coverImage: c.coverImage || resolveCategoryCoverImage(c.productCategory),
            compensationType: c.compensationType,
            payoutPerCreatorPaise: c.payoutPerCreatorPaise,
            cpcRatePaise: c.cpcRatePaise ?? 0,
            maxBonusPerCreatorPaise: c.maxBonusPerCreatorPaise ?? 0,
            barterSummary: c.barterDescription,
            deliverables: c.deliverables.map((d) => ({
              type: d.type,
              count: d.count,
              durationNote: "Vertical short deliverable"
            })),
            escrowVerified: true,
            liveDurationDays: c.liveDurationDays,
            draftTurnaroundDays: c.draftTurnaroundDays,
            deadlineDays,
            deadlineLabel: `${deadlineDays} days left`,
            slotsTotal: c.slotsTotal,
            slotsFilled: c.slotsFilled,
            appliedInitially: Boolean(c.appliedByMe),
            requiredMentions: c.requiredTags?.mentions ?? [],
            requiredHashtags: c.requiredTags?.hashtags ?? ["#ad"],
            briefSections: {
              overview: c.briefMarkdown.split("\n").find((l) => l.trim() && !l.startsWith("#")) || c.briefMarkdown,
              hookRequirements: bullets.length > 0 ? bullets : [c.briefMarkdown],
              complianceRules: [
                `Keep post live for ${c.liveDurationDays} consecutive verification days`,
                "Must include mandatory #ad disclosure in caption"
              ]
            },
            targetUrl: c.targetUrl
          });
          setDeliveryDays(String(c.draftTurnaroundDays));
          if (c.appliedByMe) setAppliedState(true);
          return;
        } catch {
          // Fallback to mock brief if unauthenticated
        }
      }

      if (!active) return;
      const matched = getAllMarketplaceCampaigns().find((c) => c.id === campaignId);
      if (matched) setCampaign(matched);
      const idToCheck = matched?.id || campaignId;
      if (idToCheck && getAppliedCampaignIds().includes(idToCheck)) {
        setAppliedState(true);
      }
    }
    void loadBrief();
    return () => {
      active = false;
    };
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

  const [submittingApply, setSubmittingApply] = useState(false);

  const handleApplySubmit = async (e: React.FormEvent) => {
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

    if (/^[a-f0-9]{24}$/i.test(campaign.id)) {
      setSubmittingApply(true);
      try {
        await apiPost(`/api/v1/campaigns/${encodeURIComponent(campaign.id)}/apply`, {
          pitch: pitchText.trim(),
          selectedPlatform: selectedPlatform.split(" ")[0] || "YOUTUBE",
          contentFormat,
          proposedTurnaroundDays: Math.min(30, Math.max(1, Number(deliveryDays) || 4)),
          publishWindow,
          ...(portfolioRef ? { featuredClipId: portfolioRef } : {}),
          shippingPreference: shippingOption,
          ratePreference,
          ...(ratePreference === "COUNTER_QUOTE"
            ? { counterQuotePaise: Math.round(Number(counterQuoteInr) * 100) }
            : {}),
          usageRightsAccepted: usageRightsOk,
          complianceConfirmed: true
        });
        setAppliedState(true);
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status !== 401) {
          setFormError(err.message);
          return;
        }
      } finally {
        setSubmittingApply(false);
      }
    }

    markCampaignApplied(campaign.id);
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
          className="clay-btn clay-btn-white inline-flex items-center gap-2 px-4 py-2 text-xs font-jetbrains font-bold text-[#1C1715]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Campaign Marketplace</span>
        </Link>
        <span className="clay-pill bg-[#FFFDF9] px-3 py-1 font-jetbrains text-[11px] text-[#766E6A]">
          Brief ID: <strong className="text-[#1C1715]">{campaign.code}</strong>
        </span>
      </div>

      {/* Hero Brief Header */}
      <div className="clay-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="flex flex-col sm:flex-row gap-5 items-start">
            <div className="w-full sm:w-44 h-32 rounded-[22px] overflow-hidden clay-well p-1.5 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={campaign.coverImage}
                alt={campaign.title}
                className="w-full h-full object-cover rounded-[16px]"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                <span className="px-3 py-0.5 rounded-full clay-btn-plum font-bold">
                  {campaign.brandName}
                </span>
                <span className="px-3 py-0.5 rounded-full clay-btn-sunny font-bold">
                  {campaign.niche}
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full clay-pill bg-[#E8F1EC] text-[#173020] font-bold">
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
              <div className="px-4 py-3 rounded-full clay-card-mint text-white font-spaceGrotesk text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Applied · Pitch Under Brand Review</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={scrollToApply}
                className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-6 py-3 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#F7BE54]" />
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#E2D8C7]">
          <div className="clay-well p-4">
            <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">Base Payout</span>
            <p className="font-syne font-black text-xl text-[#1C1715] tabular-nums">
              {formatINR(campaign.payoutPerCreatorPaise)}
            </p>
            <span className="text-[10px] font-jetbrains font-bold text-[#173020]">
              Est. Net (10% TDS): {formatINR(estNetPostTds)}
            </span>
          </div>

          <div className="clay-well p-4">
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

          <div className="clay-well p-4">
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

          <div className="clay-card-blush p-4">
            <span className="text-[10px] font-jetbrains uppercase text-[#881A20] font-bold">
              Draft Turnaround
            </span>
            <p className="font-syne font-black text-xl text-[#881A20]">
              {campaign.draftTurnaroundDays} Days
            </p>
            <span className="text-[10px] font-jetbrains text-[#453E3B]">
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
          <div className="lg:col-span-2 clay-card p-6 space-y-6">
            <div className="space-y-3">
              <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                Creative Hook &amp; Talking Points
              </h4>
              <ul className="space-y-2.5">
                {campaign.briefSections.hookRequirements.map((req, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 clay-well p-3.5 text-xs sm:text-sm font-sans text-[#1C1715]"
                  >
                    <span className="px-2.5 py-0.5 rounded-full clay-btn-mint font-jetbrains font-bold text-[10px] shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E2D8C7]">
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
            <div className="clay-card p-5 space-y-3">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">Deliverables</h4>
              <div className="space-y-2">
                {campaign.deliverables.map((d, idx) => (
                  <div
                    key={idx}
                    className="clay-well p-3.5 flex items-center justify-between gap-2"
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

            <div className="clay-card p-5 space-y-3">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">
                Required Mentions &amp; Tags
              </h4>
              <div className="flex flex-wrap gap-2">
                {[...campaign.requiredMentions, ...campaign.requiredHashtags].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleCopy(tag)}
                    className="clay-btn clay-btn-white inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-jetbrains font-bold text-[#1C1715]"
                  >
                    <span>{tag}</span>
                    {copiedTag === tag ? (
                      <Check className="w-3 h-3 text-[#173020]" />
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
          <div className="clay-card-mint text-white p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-jetbrains text-xs font-bold text-[#D1FAE5]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>APPLICATION SUBMITTED · ESCROW RESERVED PENDING ACCEPTANCE</span>
              </div>
              <button
                type="button"
                onClick={() => setAppliedState(false)}
                className="clay-btn clay-btn-white px-4 py-1.5 text-[11px] font-jetbrains font-bold self-start sm:self-auto"
              >
                Edit / Update Pitch
              </button>
            </div>

            <div className="bg-black/15 rounded-2xl p-4 shadow-[inset_0_3px_8px_rgba(12,72,52,0.25)] space-y-1">
              <span className="font-jetbrains text-[10px] uppercase text-[#DAE8E0]">
                Your Pitch to {campaign.brandName}
              </span>
              <p className="text-xs sm:text-sm font-sans text-white leading-relaxed">
                &ldquo;{pitchText}&rdquo;
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 font-jetbrains text-[11px]">
              <div className="bg-white/20 px-3.5 py-2.5 rounded-2xl">
                <span className="block text-[10px] text-white/75">CHANNEL</span>
                <span className="font-bold">{selectedPlatform}</span>
              </div>
              <div className="bg-white/20 px-3.5 py-2.5 rounded-2xl">
                <span className="block text-[10px] text-white/75">CREATIVE FORMAT</span>
                <span className="font-bold">{contentFormat}</span>
              </div>
              <div className="bg-white/20 px-3.5 py-2.5 rounded-2xl">
                <span className="block text-[10px] text-white/75">DRAFT TURNAROUND</span>
                <span className="font-bold">
                  {deliveryDays} Days · {publishWindow}
                </span>
              </div>
              <div className="bg-white/20 px-3.5 py-2.5 rounded-2xl">
                <span className="block text-[10px] text-white/75">RATE &amp; SAMPLE</span>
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
            className="clay-card p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2D8C7]">
              <div>
                <span className="inline-flex items-center gap-1.5 font-jetbrains text-[11px] font-bold text-[#881A20]">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>CREATOR APPLICATION SPECS · {campaign.code}</span>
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
              <div className="clay-card-blush px-4 py-3 font-jetbrains text-xs font-bold text-[#881A20]">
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
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-sans font-bold text-[#1C1715]"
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
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-sans font-bold text-[#1C1715]"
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
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-jetbrains font-bold text-[#1C1715]"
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
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-sans font-bold text-[#1C1715]"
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
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-sans font-bold text-[#1C1715]"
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
                    className={`clay-btn py-2.5 px-3 font-bold ${
                      shippingOption === "NEED_PRODUCT" ? "clay-btn-mint" : "clay-btn-white"
                    }`}
                  >
                    Ship Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setShippingOption("HAVE_PRODUCT")}
                    className={`clay-btn py-2.5 px-3 font-bold ${
                      shippingOption === "HAVE_PRODUCT" ? "clay-btn-mint" : "clay-btn-white"
                    }`}
                  >
                    Have Product
                  </button>
                </div>
              </div>
            </div>

            {/* Compensation Quote + Attestations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 clay-well p-4">
              <div className="space-y-2">
                <span className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                  Compensation Preference
                </span>
                <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRatePreference("ACCEPT_OFFER")}
                    className={`clay-btn px-3.5 py-2 font-bold ${
                      ratePreference === "ACCEPT_OFFER" ? "clay-btn-sunny" : "clay-btn-white"
                    }`}
                  >
                    Accept Listed ({formatINR(campaign.payoutPerCreatorPaise)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRatePreference("COUNTER_QUOTE")}
                    className={`clay-btn px-3.5 py-2 font-bold ${
                      ratePreference === "COUNTER_QUOTE" ? "clay-btn-sunny" : "clay-btn-white"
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
                      className="clay-input w-32 px-3 py-1.5 text-xs font-jetbrains font-bold"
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
                  className="clay-input flex-1 p-4 text-xs sm:text-sm font-sans text-[#1C1715] placeholder:text-[#766E6A]"
                />

                <button
                  type="submit"
                  disabled={submittingApply}
                  className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-sm px-7 py-4 flex items-center justify-center gap-2 shrink-0 sm:min-w-[180px] disabled:opacity-60"
                >
                  <Send className="w-4 h-4 text-[#F7BE54]" />
                  <span>{submittingApply ? "Applying..." : "Apply Now"}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
