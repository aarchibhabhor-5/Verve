"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import { MARKETPLACE_CAMPAIGNS, formatINR } from "@/lib/creatorMockData";
import {
  ArrowLeft,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  ExternalLink,
  X
} from "lucide-react";

export default function CreatorCampaignDetailPage() {
  const params = useParams();
  const rawSlug = params?.slug;
  const campaignId = Array.isArray(rawSlug) ? rawSlug[1] : undefined;

  const campaign =
    MARKETPLACE_CAMPAIGNS.find((c) => c.id === campaignId) || MARKETPLACE_CAMPAIGNS[0];

  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [appliedState, setAppliedState] = useState(Boolean(campaign.appliedInitially));
  const [pitchText, setPitchText] = useState(
    `Hi ${campaign.brandName} team! I specialize in high-retention ${campaign.niche.toLowerCase()} Shorts (6.8% avg engagement, Mumbai/Bengaluru Tier-1 audience). I can deliver draft v1 within ${campaign.draftTurnaroundDays} days with clean daylight b-roll and full #ad compliance.`
  );
  const [deliveryDays, setDeliveryDays] = useState(String(campaign.draftTurnaroundDays));
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  const handleCopy = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedTag(val);
    setTimeout(() => setCopiedTag(null), 1500);
  };

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedState(true);
    setApplyModalOpen(false);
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

          <div className="shrink-0 flex flex-col sm:items-end gap-2">
            {appliedState ? (
              <div className="px-4 py-3 rounded-xl bg-[#E8F1EC] border-2 border-[#173020] text-[#173020] font-spaceGrotesk text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Applied · Pitch Under Brand Review</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setApplyModalOpen(true)}
                className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-6 py-3 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#6E1318] flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#EAA023]" />
                <span>Apply With Pitch →</span>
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

      {appliedState && (
        <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-2">
          <div className="flex items-center gap-2 font-jetbrains text-xs font-bold text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            <span>[APPLICATION_SUBMITTED] · ESCROW RESERVED PENDING ACCEPTANCE</span>
          </div>
          <p className="text-xs sm:text-sm font-sans text-[#FAF6EE]/85 leading-relaxed">
            Your submitted pitch: &ldquo;{pitchText}&rdquo;
          </p>
        </div>
      )}

      {/* Apply Modal */}
      {applyModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1C1715]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleApplySubmit}
            className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-xl max-w-lg w-full space-y-4"
          >
            <div className="flex items-start justify-between border-b-2 border-[#1C1715] pb-3">
              <div>
                <span className="text-[10px] font-jetbrains font-bold text-[#173020]">
                  APPLY TO CAMPAIGN · {campaign.code}
                </span>
                <h4 className="font-bricolage font-extrabold text-2xl text-[#1C1715]">
                  Submit Your Pitch
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                aria-label="Close apply dialog"
                className="p-1.5 rounded-lg border border-[#1C1715]/20 hover:border-[#1C1715]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pitch-input"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
              >
                Creative Angle &amp; Audience Fit
              </label>
              <textarea
                id="pitch-input"
                rows={4}
                required
                value={pitchText}
                onChange={(e) => setPitchText(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs sm:text-sm font-sans text-[#1C1715] focus:outline-none focus:border-[#EAA023]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="turnaround-input"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]"
              >
                Draft v1 Turnaround Commitment (Days)
              </label>
              <input
                id="turnaround-input"
                type="number"
                min={1}
                max={campaign.draftTurnaroundDays}
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(e.target.value)}
                className="w-32 px-3 py-2 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-jetbrains font-bold text-[#1C1715]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                className="px-4 py-2 rounded-xl border-2 border-[#1C1715]/30 bg-[#FAF6EE] font-spaceGrotesk font-bold text-xs text-[#1C1715]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-5 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318]"
              >
                Submit Application →
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
