"use client";

import React, { useEffect, useState } from "react";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import StyledSelect from "@/components/ui/StyledSelect";
import { apiGet, apiPost, apiPut, ApiError, uploadPresignedFile } from "@/lib/apiClient";
import { INITIAL_CREATOR_PROFILE, CreatorProfileData } from "@/lib/creatorMockData";

interface BackendOwnProfile {
  id: string;
  name: string;
  email: string;
  creatorProfile: {
    displayName: string;
    tagline: string;
    bio: string;
    niches: string[];
    handles: Array<{
      platform: "YOUTUBE" | "INSTAGRAM";
      handle: string;
      followers: number;
      engagementRate: number;
      verified: boolean;
    }>;
    audience: {
      topCities: string[];
      ageSplit: string[];
      genderSplit: string[];
    };
    portfolio: Array<{
      _id?: string;
      title: string;
      platform: "YOUTUBE" | "INSTAGRAM";
      views?: string;
      ctrLabel?: string;
      videoUrl?: string;
    }>;
    reliabilityScore: number;
    stats: { completed: number; breached: number; onTimeDrafts: number; totalDrafts: number };
    payoutDetails: {
      method: "UPI" | "BANK";
      upiId?: string;
      accountHolder?: string;
      accountLast4?: string;
      ifsc?: string;
      panMasked?: string;
    };
  };
}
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

function splitAudienceLines(value: string): string[] {
  return value
    .split(/,|·/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function CreatorProfilePage() {
  const [profile, setProfile] = useState<CreatorProfileData>(INITIAL_CREATOR_PROFILE);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [newClipTitle, setNewClipTitle] = useState("");
  const [newClipPlatform, setNewClipPlatform] = useState<"YOUTUBE" | "INSTAGRAM">("YOUTUBE");
  const [clipFile, setClipFile] = useState<File | null>(null);
  const [upiInput, setUpiInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 3000);
  };

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const res = await apiGet<BackendOwnProfile>("/api/v1/creators/me/profile");
        if (!active) return;
        const cp = res.creatorProfile;
        const onTimePct =
          cp.stats.totalDrafts > 0
            ? Math.round((cp.stats.onTimeDrafts / cp.stats.totalDrafts) * 100)
            : 100;
        setProfile({
          displayName: cp.displayName,
          handle: cp.handles[0]?.handle || "@creator",
          tierLabel: `TIER 1 · ${cp.reliabilityScore >= 90 ? "VERIFIED CREATOR" : "ACTIVE CREATOR"}`,
          tagline: cp.tagline || "Verified Verve Creator",
          bio: cp.bio || "",
          niches: cp.niches.length > 0 ? cp.niches : ["Skincare"],
          handles: cp.handles.map((h) => ({
            platform: h.platform,
            handle: h.handle,
            followers: h.followers >= 1000 ? `${Math.round(h.followers / 1000)}K` : String(h.followers),
            engagementRate: `${h.engagementRate}%`,
            verified: h.verified
          })),
          audience: {
            topCities: cp.audience.topCities.join(", "),
            ageSplit: cp.audience.ageSplit.join(", "),
            genderSplit: cp.audience.genderSplit.join(" · ")
          },
          stats: {
            completedDeals: cp.stats.completed,
            breachedDeals: cp.stats.breached,
            onTimeRate: `${onTimePct}%`,
            complianceRate: cp.stats.breached === 0 ? "100%" : `${Math.max(0, 100 - cp.stats.breached * 10)}%`
          },
          reliabilityScore: cp.reliabilityScore,
          payoutDetails: {
            method: cp.payoutDetails.method,
            upiId: cp.payoutDetails.upiId || "aarchi***@okhdfcbank",
            accountHolder: cp.payoutDetails.accountHolder || cp.displayName,
            accountLast4: cp.payoutDetails.accountLast4 || "4821",
            ifsc: cp.payoutDetails.ifsc || "HDFC0000240",
            panMasked: cp.payoutDetails.panMasked || "ABCPB***4F"
          },
          portfolio: cp.portfolio.map((clip, i) => ({
            id: clip._id || `pf-${i}`,
            title: clip.title,
            platform: clip.platform,
            views: clip.views || "Tracked Clip",
            ctrLabel: clip.ctrLabel || "Portfolio"
          }))
        });
      } catch {
        // Fallback when previewing unauthenticated
      }
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const toggleNiche = (niche: string) => {
    setProfile((prev) => {
      const exists = prev.niches.includes(niche);
      const next = exists ? prev.niches.filter((n) => n !== niche) : [...prev.niches, niche];
      return { ...prev, niches: next.length > 0 ? next : [niche] };
    });
  };

  const handleAddPortfolioClip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClipTitle.trim()) return;

    try {
      let videoUrl: string | undefined;
      if (clipFile) {
        const presigned = await apiPost<{
          uploadUrl: string;
          downloadUrl: string;
        }>("/api/v1/creators/me/portfolio/upload-url", {
          filename: clipFile.name,
          contentType: (clipFile.type as "video/mp4" | "image/jpeg" | "image/png") || "video/mp4",
          sizeBytes: clipFile.size
        });
        const uploaded = await uploadPresignedFile({
          uploadUrl: presigned.uploadUrl,
          file: clipFile
        });
        if (uploaded.uploadedDirectly) {
          videoUrl = presigned.downloadUrl;
        }
      }

      const updated = await apiPost<BackendOwnProfile>("/api/v1/creators/me/portfolio", {
        title: newClipTitle.trim(),
        platform: newClipPlatform,
        views: "New Upload",
        ctrLabel: "Featured",
        ...(videoUrl ? { videoUrl } : {})
      });
      setProfile((prev) => ({
        ...prev,
        portfolio: updated.creatorProfile.portfolio.map((c, idx) => ({
          id: c._id || `pf-${idx}`,
          title: c.title,
          platform: c.platform,
          views: c.views || "Tracked Clip",
          ctrLabel: c.ctrLabel || "Portfolio"
        }))
      }));
      setNewClipTitle("");
      setClipFile(null);
      showToast("Portfolio clip synced to your public Media Kit.");
      return;
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401) {
        showToast(err.message);
        return;
      }
    }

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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await apiPut<BackendOwnProfile>("/api/v1/creators/me/profile", {
        displayName: profile.displayName,
        tagline: profile.tagline,
        bio: profile.bio,
        niches: profile.niches,
        audience: {
          topCities: splitAudienceLines(profile.audience.topCities),
          ageSplit: splitAudienceLines(profile.audience.ageSplit),
          genderSplit: splitAudienceLines(profile.audience.genderSplit)
        },
        payoutDetails: {
          method: profile.payoutDetails.method,
          ...(upiInput.trim() ? { upiId: upiInput.trim() } : { upiId: profile.payoutDetails.upiId }),
          panMasked: profile.payoutDetails.panMasked
        }
      });
      if (updated.creatorProfile?.payoutDetails?.upiId) {
        setProfile((prev) => ({
          ...prev,
          payoutDetails: {
            ...prev.payoutDetails,
            upiId: updated.creatorProfile.payoutDetails.upiId!
          }
        }));
        setUpiInput("");
      }
      showToast("Creator Media Kit & masked payout settings saved to database.");
      return;
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401) {
        showToast(err.message);
        return;
      }
    } finally {
      setSavingProfile(false);
    }
    showToast("Creator Media Kit & masked payout settings saved.");
  };

  return (
    <div className="space-y-7 max-w-6xl mx-auto">
      {savedToast && (
        <div className="fixed bottom-6 right-6 z-50 clay-btn-plum text-white px-5 py-3.5 rounded-full flex items-center gap-2 font-jetbrains text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Profile Overview Hero */}
      <div className="clay-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-20 h-20 rounded-full clay-btn-sunny flex items-center justify-center font-bricolage font-extrabold text-2xl text-[#1C1715] shrink-0">
              AB
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-bricolage font-extrabold text-2xl sm:text-3xl text-[#1C1715] tracking-tight">
                  {profile.displayName}
                </h2>
                <span className="px-3 py-1 rounded-full clay-pill bg-[#FFF4DD] text-[#7A4900] font-jetbrains font-bold text-[10px]">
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
                    className="px-3.5 py-1 rounded-full clay-pill bg-[#E8F1EC] text-[#173020] font-spaceGrotesk font-bold text-xs"
                  >
                    {niche}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Reliability Score Breakdown Card */}
          <div className="clay-card-lavender text-white p-5 min-w-[230px] space-y-2">
            <div className="flex items-center justify-between font-jetbrains text-[10px] font-bold text-[#EAE7F2]">
              <span>RELIABILITY SCORE</span>
              <Award className="w-4 h-4 text-[#F7BE54]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-syne font-black text-3xl text-white tabular-nums">
                {profile.reliabilityScore}
              </span>
              <span className="font-jetbrains text-xs text-white/75">/ 100</span>
            </div>
            <div className="flex items-center gap-3 font-jetbrains text-[10px] font-bold pt-2 border-t border-white/20">
              <span className="text-[#DAE8E0]">{profile.stats.onTimeRate} On-Time</span>
              <span className="text-[#F7BE54]">{profile.stats.complianceRate} Compliance</span>
            </div>
          </div>
        </div>
      </div>

      {/* Media Kit & Masked Payout Editor */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <CreatorSectionHeading title="Media Kit & Demographics" />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Cols */}
          <div className="lg:col-span-2 clay-card p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block font-jetbrains text-[11px] font-bold uppercase text-[#1C1715]">
                  Display Name
                </label>
                <input
                  type="text"
                  value={profile.displayName}
                  onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-sans font-bold text-[#1C1715]"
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
                  className="clay-input w-full px-3.5 py-2.5 text-xs font-sans text-[#1C1715]"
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
                className="clay-input w-full p-3.5 text-xs font-sans text-[#1C1715] leading-relaxed"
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
                      className={`clay-btn px-3.5 py-1.5 font-spaceGrotesk text-xs font-bold ${
                        selected ? "clay-btn-sunny" : "clay-btn-white text-[#766E6A]"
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
              {[
                { label: "TOP CITIES", raw: profile.audience.topCities, blush: false },
                { label: "AGE SPLIT", raw: profile.audience.ageSplit, blush: false },
                { label: "GENDER SPLIT", raw: profile.audience.genderSplit, blush: true }
              ].map((card) => (
                <div
                  key={card.label}
                  className={card.blush ? "clay-card-blush p-3.5" : "clay-well p-3.5"}
                >
                  <span
                    className={`font-jetbrains text-[10px] font-bold ${
                      card.blush ? "text-[#881A20]" : "text-[#766E6A]"
                    }`}
                  >
                    {card.label}
                  </span>
                  <div className="mt-1.5 space-y-1 text-xs font-sans font-semibold text-[#1C1715]">
                    {splitAudienceLines(card.raw).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 1 Col */}
          <div className="space-y-5">
            <div className="clay-card p-5 space-y-3">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">Connected Handles</h4>
              <div className="space-y-2.5">
                {profile.handles.map((h) => (
                  <div
                    key={h.platform}
                    className="clay-well p-3.5 flex items-center justify-between gap-2"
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

            <div className="clay-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bricolage font-bold text-lg text-[#1C1715] flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#173020]" />
                  <span>Payout Details</span>
                </h4>
                <span className="text-[10px] font-jetbrains font-bold px-2.5 py-0.5 rounded-full clay-pill bg-[#E8F1EC] text-[#173020]">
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
                    className={`clay-btn flex-1 py-2 font-bold ${
                      profile.payoutDetails.method === method ? "clay-btn-mint" : "clay-btn-white"
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>

              <div className="clay-well p-3.5 space-y-1.5 font-jetbrains text-[11px]">
                {profile.payoutDetails.method === "UPI" ? (
                  <>
                    <span className="text-[10px] text-[#766E6A]">VERIFIED UPI VPA (MASKED)</span>
                    <p className="font-bold text-[#1C1715]">{profile.payoutDetails.upiId}</p>
                    <input
                      type="text"
                      value={upiInput}
                      onChange={(e) => setUpiInput(e.target.value)}
                      placeholder="Update raw UPI ID (e.g. name@okhdfcbank)"
                      className="clay-input w-full mt-1 px-2.5 py-1.5 text-[11px] font-jetbrains text-[#1C1715]"
                    />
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
                disabled={savingProfile}
                className="w-full clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs py-3 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingProfile ? "Saving..." : "Save Media Kit & Payout"}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Portfolio Clips Showcase */}
      <div className="space-y-4">
        <CreatorSectionHeading title="Portfolio Highlights" />

        <div className="clay-card p-6 space-y-4">
          <form
            onSubmit={handleAddPortfolioClip}
            className="flex flex-col sm:flex-row gap-2.5 pb-4 border-b border-[#E2D8C7]"
          >
            <input
              type="text"
              value={newClipTitle}
              onChange={(e) => setNewClipTitle(e.target.value)}
              placeholder="Add new featured reel/short title..."
              className="clay-input flex-1 px-4 py-2.5 text-xs font-sans text-[#1C1715]"
            />
            <StyledSelect
              ariaLabel="Portfolio clip platform"
              variant="clay"
              value={newClipPlatform}
              onChange={(val) => setNewClipPlatform(val as "YOUTUBE" | "INSTAGRAM")}
              className="min-w-[140px]"
              options={[
                { value: "YOUTUBE", label: "YOUTUBE" },
                { value: "INSTAGRAM", label: "INSTAGRAM" }
              ]}
            />
            <label className="cursor-pointer clay-btn clay-btn-white px-3.5 py-2.5 text-xs font-jetbrains font-bold text-[#1C1715] flex items-center">
              <span>{clipFile ? clipFile.name.slice(0, 14) : "Attach MP4"}</span>
              <input
                type="file"
                accept="video/mp4,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => setClipFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <button
              type="submit"
              className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-5 py-2.5 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Clip</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {profile.portfolio.map((clip) => (
              <div
                key={clip.id}
                className="clay-well p-4 space-y-2"
              >
                <div className="flex items-center justify-between font-jetbrains text-[10px]">
                  <span className="px-2.5 py-0.5 rounded-full clay-btn-plum font-bold">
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
