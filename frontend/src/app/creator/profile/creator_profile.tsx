"use client";

import React, { useState } from "react";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import { INITIAL_CREATOR_PROFILE, CreatorProfileData } from "@/lib/creatorMockData";
import {
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Plus,
  Video,
  Award,
  Save
} from "lucide-react";

const ALL_NICHES = ["Skincare", "Lifestyle", "Streetwear", "Tech", "Fitness", "Food & Coffee"];

export default function CreatorProfilePage() {
  const [profile, setProfile] = useState<CreatorProfileData>(INITIAL_CREATOR_PROFILE);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [newClipTitle, setNewClipTitle] = useState("");
  const [newClipPlatform, setNewClipPlatform] = useState<"YOUTUBE" | "INSTAGRAM">("YOUTUBE");

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 3000);
  };

  const toggleNiche = (niche: string) => {
    setProfile((prev) => {
      const exists = prev.niches.includes(niche);
      const next = exists ? prev.niches.filter((n) => n !== niche) : [...prev.niches, niche];
      return { ...prev, niches: next.length > 0 ? next : [niche] };
    });
  };

  const handleAddPortfolioClip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClipTitle.trim()) return;
    setProfile((prev) => ({
      ...prev,
      portfolio: [
        {
          id: `pf-${Date.now()}`,
          title: newClipTitle.trim(),
          platform: newClipPlatform,
          views: "Pending Metrics",
          ctrLabel: "New Upload"
        },
        ...prev.portfolio
      ]
    }));
    setNewClipTitle("");
    showToast("Portfolio highlight added to public media kit.");
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    showToast("Creator Media Kit & masked payout settings saved.");
  };

  return (
    <div className="space-y-7 max-w-6xl mx-auto">
      {savedToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1C1715] text-[#FAF6EE] border-2 border-[#EAA023] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-2 font-jetbrains text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Profile Overview Hero */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-20 h-20 rounded-full bg-[#EAA023] border-2 border-[#1C1715] flex items-center justify-center font-bricolage font-extrabold text-2xl text-[#1C1715] shrink-0 shadow-retro-sm">
              AB
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-bricolage font-extrabold text-2xl sm:text-3xl text-[#1C1715] tracking-tight">
                  {profile.displayName}
                </h2>
                <span className="px-3 py-0.5 rounded-full bg-[#FFF4DD] text-[#B8780E] font-jetbrains font-bold text-[10px] border border-[#EAA023]">
                  {profile.tierLabel}
                </span>
              </div>

              <p className="font-sans italic text-xs sm:text-sm text-[#453E3B]">
                {profile.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {profile.niches.map((niche) => (
                  <span
                    key={niche}
                    className="px-3 py-0.5 rounded-full bg-[#E8F1EC] text-[#173020] font-spaceGrotesk font-bold text-xs border border-[#173020]/30"
                  >
                    {niche}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Reliability Score Breakdown Box */}
          <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-2xl p-4 shadow-retro-sm min-w-[220px] space-y-1.5">
            <div className="flex items-center justify-between font-jetbrains text-[10px] font-bold text-emerald-300">
              <span>[RELIABILITY_SCORE]</span>
              <Award className="w-4 h-4 text-[#EAA023]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-syne font-black text-3xl text-[#FAF6EE] tabular-nums">
                {profile.reliabilityScore}
              </span>
              <span className="font-jetbrains text-xs text-[#FAF6EE]/70">/ 100</span>
            </div>
            <div className="flex items-center gap-3 font-jetbrains text-[10px] font-bold pt-1 border-t border-[#FAF6EE]/15">
              <span className="text-emerald-300">{profile.stats.onTimeRate} On-Time</span>
              <span className="text-[#EAA023]">{profile.stats.complianceRate} Compliance</span>
            </div>
          </div>
        </div>
      </div>

      {/* Media Kit & Masked Payout Editor */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <CreatorSectionHeading title="Media Kit & Demographics" />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Cols */}
          <div className="lg:col-span-2 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                  Display Name
                </label>
                <input
                  type="text"
                  value={profile.displayName}
                  onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans font-bold text-[#1C1715]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                  Tagline
                </label>
                <input
                  type="text"
                  value={profile.tagline}
                  onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans text-[#1C1715]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                Creator Bio (Shown in Brand Applicant Drawer)
              </label>
              <textarea
                rows={3}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                className="w-full p-3.5 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans text-[#1C1715] leading-relaxed"
              />
            </div>

            <div className="space-y-2">
              <span className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                Select Creator Niches
              </span>
              <div className="flex flex-wrap gap-2">
                {ALL_NICHES.map((niche) => {
                  const selected = profile.niches.includes(niche);
                  return (
                    <button
                      key={niche}
                      type="button"
                      onClick={() => toggleNiche(niche)}
                      className={`px-3 py-1 rounded-full font-spaceGrotesk text-xs font-bold border-2 transition-all ${
                        selected
                          ? "bg-[#EAA023] text-[#1C1715] border-[#1C1715]"
                          : "bg-[#FAF6EE] text-[#766E6A] border-[#1C1715]/25 hover:border-[#1C1715]"
                      }`}
                    >
                      {selected ? "✓ " : "+ "}
                      {niche}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/20">
                <span className="font-jetbrains text-[10px] font-bold text-[#766E6A]">TOP CITIES</span>
                <p className="text-xs font-sans font-semibold text-[#1C1715] mt-1">
                  {profile.audience.topCities}
                </p>
              </div>
              <div className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/20">
                <span className="font-jetbrains text-[10px] font-bold text-[#766E6A]">AGE SPLIT</span>
                <p className="text-xs font-sans font-semibold text-[#1C1715] mt-1">
                  {profile.audience.ageSplit}
                </p>
              </div>
              <div className="bg-[#F9ECEC] p-3 rounded-xl border border-[#881A20]/30">
                <span className="font-jetbrains text-[10px] font-bold text-[#881A20]">GENDER SPLIT</span>
                <p className="text-xs font-sans font-semibold text-[#1C1715] mt-1">
                  {profile.audience.genderSplit}
                </p>
              </div>
            </div>
          </div>

          {/* Right 1 Col */}
          <div className="space-y-5">
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro space-y-3">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">Connected Handles</h4>
              <div className="space-y-2.5">
                {profile.handles.map((h) => (
                  <div
                    key={h.platform}
                    className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/20 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-jetbrains text-[10px] font-bold text-[#173020]">
                        <span>{h.platform}</span>
                        {h.verified && <CheckCircle2 className="w-3 h-3" />}
                      </div>
                      <p className="font-spaceGrotesk font-bold text-xs text-[#1C1715]">{h.handle}</p>
                      <p className="font-jetbrains text-[10px] text-[#766E6A]">
                        {h.followers} · {h.engagementRate} ER
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bricolage font-bold text-lg text-[#1C1715] flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#173020]" />
                  <span>Payout Details</span>
                </h4>
                <span className="text-[10px] font-jetbrains font-bold px-2 py-0.5 rounded bg-[#E8F1EC] text-[#173020]">
                  MASKED
                </span>
              </div>

              <div className="flex gap-2 font-jetbrains text-[11px]">
                {(["UPI", "BANK"] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        payoutDetails: { ...profile.payoutDetails, method }
                      })
                    }
                    className={`flex-1 py-1.5 rounded-lg font-bold border-2 ${
                      profile.payoutDetails.method === method
                        ? "bg-[#173020] text-[#FAF6EE] border-[#1C1715]"
                        : "bg-[#FAF6EE] text-[#766E6A] border-[#1C1715]/25"
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>

              <div className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/20 space-y-1.5 font-jetbrains text-[11px]">
                {profile.payoutDetails.method === "UPI" ? (
                  <>
                    <span className="text-[10px] text-[#766E6A]">VERIFIED UPI VPA (MASKED)</span>
                    <p className="font-bold text-[#1C1715]">{profile.payoutDetails.upiId}</p>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] text-[#766E6A]">SETTLEMENT ACCOUNT</span>
                    <p className="font-bold text-[#1C1715]">
                      A/C •••• {profile.payoutDetails.accountLast4} ({profile.payoutDetails.ifsc})
                    </p>
                  </>
                )}
                <p className="text-[10px] text-[#173020] flex items-center gap-1 pt-1">
                  <ShieldCheck className="w-3 h-3" /> PAN {profile.payoutDetails.panMasked} · 10% TDS active
                </p>
              </div>

              <button
                type="submit"
                className="w-full retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] flex items-center justify-center gap-2"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Media Kit &amp; Payout</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Portfolio Clips Showcase */}
      <div className="space-y-4">
        <CreatorSectionHeading title="Portfolio Highlights" />

        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
          <form
            onSubmit={handleAddPortfolioClip}
            className="flex flex-col sm:flex-row gap-2.5 pb-4 border-b border-[#1C1715]/15"
          >
            <input
              type="text"
              value={newClipTitle}
              onChange={(e) => setNewClipTitle(e.target.value)}
              placeholder="Add new featured reel/short title..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-sans text-[#1C1715]"
            />
            <select
              aria-label="Portfolio clip platform"
              value={newClipPlatform}
              onChange={(e) => setNewClipPlatform(e.target.value as "YOUTUBE" | "INSTAGRAM")}
              className="px-3 py-2 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-jetbrains font-bold text-[#1C1715]"
            >
              <option value="YOUTUBE">YOUTUBE</option>
              <option value="INSTAGRAM">INSTAGRAM</option>
            </select>
            <button
              type="submit"
              className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Clip</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {profile.portfolio.map((clip) => (
              <div
                key={clip.id}
                className="bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between font-jetbrains text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-[#1C1715] text-[#FAF6EE] font-bold">
                    {clip.platform}
                  </span>
                  <span className="text-[#173020] font-bold">{clip.ctrLabel}</span>
                </div>
                <div className="flex items-start gap-2 pt-1">
                  <Video className="w-4 h-4 text-[#881A20] shrink-0 mt-0.5" />
                  <p className="font-bricolage font-bold text-sm text-[#1C1715]">{clip.title}</p>
                </div>
                <p className="font-jetbrains text-[11px] text-[#766E6A]">{clip.views}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
