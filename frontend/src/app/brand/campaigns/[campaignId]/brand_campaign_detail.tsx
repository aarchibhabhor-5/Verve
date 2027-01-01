"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import StyledSelect from "@/components/ui/StyledSelect";
import { apiGet, apiPost, ApiError } from "@/lib/apiClient";
import {
  INITIAL_CAMPAIGNS,
  INITIAL_APPLICANTS,
  INITIAL_COLLABORATIONS,
  CLICK_TIMESERIES_DEMO,
  ApplicantRecord,
  CollaborationRecord,
  CollaborationStatus,
  CampaignStatus,
  formatINR
} from "@/lib/brandMockData";

interface TimeseriesPoint {
  day: string;
  clicks: number;
  conversions: number;
}
import {
  ArrowLeft,
  Sparkles,
  Users,
  FileText,
  BarChart3,
  Video,
  CheckCircle2,
  XCircle,
  X,
  Edit3,
  Rocket,
  Lock,
  ExternalLink,
  TrendingUp,
  AlertTriangle,
  Eye
} from "lucide-react";

type TabKey = "BRIEF" | "APPLICANTS" | "COLLABORATIONS" | "ANALYTICS";

interface CampaignDetailProps {
  campaignId?: string;
}

export default function CampaignDetailCommandCenter({
  campaignId: propCampaignId
}: CampaignDetailProps = {}) {
  const params = useParams();
  const slugParam = Array.isArray(params?.slug) ? params.slug[1] : undefined;
  const campaignId = String(propCampaignId || params?.campaignId || slugParam || "cmp-2026-001");

  const initialCampaign =
    INITIAL_CAMPAIGNS.find((c) => c.id === campaignId) || INITIAL_CAMPAIGNS[0];

  const [campaign, setCampaign] = useState(initialCampaign);
  const [activeTab, setActiveTab] = useState<TabKey>("APPLICANTS");

  const [applicants, setApplicants] = useState<ApplicantRecord[]>(
    INITIAL_APPLICANTS.filter((a) => a.campaignId === campaign.id).length > 0
      ? INITIAL_APPLICANTS.filter((a) => a.campaignId === campaign.id)
      : INITIAL_APPLICANTS
  );
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantRecord | null>(null);
  const [tierFilter, setTierFilter] = useState<"ALL" | "NANO" | "MICRO" | "MID">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "APPLIED" | "ACCEPTED" | "REJECTED">("ALL");
  const [minReliability, setMinReliability] = useState<number>(80);

  const [collaborations, setCollaborations] = useState<CollaborationRecord[]>(
    INITIAL_COLLABORATIONS.filter((col) => col.campaignId === campaign.id).length > 0
      ? INITIAL_COLLABORATIONS.filter((col) => col.campaignId === campaign.id)
      : INITIAL_COLLABORATIONS
  );

  const [analyticsSeries, setAnalyticsSeries] = useState<TimeseriesPoint[]>(CLICK_TIMESERIES_DEMO);
  const [analyticsSummary, setAnalyticsSummary] = useState<{
    totalVerifiedClicks: number;
    totalConversions: number;
    blendedCpcPaise: number;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const loadCommandCenter = useCallback(async () => {
    if (!/^[a-f0-9]{24}$/i.test(campaignId)) return;
    try {
      const [cmpRes, appRes, colRes, anaRes, tsRes] = await Promise.all([
        apiGet<{
          campaign: {
            _id: string;
            code: string;
            title: string;
            productCategory: string;
            targetAudience: string;
            niches: string[];
            briefMarkdown: string;
            deliverables: Array<{ type: "REEL" | "SHORT" | "STORY" | "POST"; count: number }>;
            requiredTags: { mentions: string[]; hashtags: string[] };
            compensationType: "FIXED" | "AFFILIATE_CPC" | "BARTER_CASH";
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
          };
        }>(`/api/v1/campaigns/${encodeURIComponent(campaignId)}`),
        apiGet<{
          items: Array<{
            id: string;
            campaignId: string;
            pitch: string;
            status: "APPLIED" | "ACCEPTED" | "REJECTED";
            createdAt: string;
            creator: {
              id: string;
              displayName: string;
              primaryHandle: string;
              primaryPlatform: "YOUTUBE" | "INSTAGRAM";
              totalFollowers: number;
              followerTier: "NANO" | "MICRO" | "MID";
              maxEngagementRate: number;
              reliabilityScore: number;
              niches: string[];
              bio: string;
              audience: { topCities: string[]; ageSplit: string[]; genderSplit: string[] };
              stats: { completed: number; breached: number; onTimeDrafts: number; totalDrafts: number };
              portfolio: Array<{ title: string; platform: string; views?: string }>;
            };
          }>;
        }>(`/api/v1/campaigns/${encodeURIComponent(campaignId)}/applicants`),
        apiGet<{
          items: Array<{
            id: string;
            campaignId: string;
            status: CollaborationStatus;
            escrowLocked: number;
            daysVerified: number;
            contractedDays: number;
            verifiedClicks: number;
            conversions: number;
            trackingSlug?: string;
            livePostUrl?: string;
            breach?: { reason: string | null };
            selectedPlatform: "YOUTUBE" | "INSTAGRAM";
            creator?: { displayName?: string; primaryHandle?: string };
            drafts?: unknown[];
          }>;
        }>(`/api/v1/campaigns/${encodeURIComponent(campaignId)}/collaborations?limit=50`),
        apiGet<{
          summary: {
            totalVerifiedClicks: number;
            totalConversions: number;
            blendedCpcPaise: number;
          };
        }>(`/api/v1/campaigns/${encodeURIComponent(campaignId)}/analytics`).catch(() => null),
        apiGet<{
          series: Array<{ date: string; uniqueClicks: number }>;
        }>(`/api/v1/campaigns/${encodeURIComponent(campaignId)}/analytics/timeseries?interval=day`).catch(
          () => null
        )
      ]);

      const c = cmpRes.campaign;
      setCampaign({
        id: c._id,
        code: c.code,
        title: c.title,
        productCategory: c.productCategory,
        targetAudience: c.targetAudience,
        niches: c.niches,
        briefMarkdown: c.briefMarkdown,
        deliverables: c.deliverables,
        requiredTags: c.requiredTags,
        compensationType: c.compensationType,
        payoutPerCreatorPaise: c.payoutPerCreator,
        cpcRatePaise: c.cpcRate ?? 0,
        maxBonusPerCreatorPaise: c.maxBonusPerCreator ?? 0,
        barterDescription: c.barterDescription,
        targetUrl: c.targetUrl,
        liveDurationDays: c.liveDurationDays,
        draftTurnaroundDays: c.draftTurnaroundDays,
        applicationDeadline: String(c.applicationDeadline).slice(0, 10),
        slots: c.slots,
        slotsFilled: c.slotsFilled,
        applicantCount: c.applicantCount,
        budgetTotalPaise: c.budgetTotal,
        budgetCommittedPaise: c.budgetCommitted,
        status: c.status,
        coverImage: c.coverImage,
        createdAt: String(c.createdAt).slice(0, 10)
      });

      setApplicants(
        appRes.items.map((item) => ({
          id: item.creator.id,
          collabId: item.id,
          campaignId: item.campaignId,
          name: item.creator.displayName,
          handle: item.creator.primaryHandle,
          platform: item.creator.primaryPlatform,
          followerCount: item.creator.totalFollowers,
          followerTier: item.creator.followerTier,
          engagementRate: item.creator.maxEngagementRate,
          reliabilityScore: item.creator.reliabilityScore,
          niche: item.creator.niches[0] || "Lifestyle",
          bio: item.creator.bio,
          pitch: item.pitch,
          status:
            item.status === "REJECTED"
              ? "REJECTED"
              : item.status === "APPLIED"
              ? "APPLIED"
              : "ACCEPTED",
          appliedAt: item.createdAt,
          audience: {
            topCities: item.creator.audience.topCities,
            ageSplit: item.creator.audience.ageSplit.join(", "),
            genderSplit: item.creator.audience.genderSplit.join(" · ")
          },
          stats: item.creator.stats,
          portfolio: item.creator.portfolio.map((p) => ({
            title: p.title,
            platform: p.platform,
            views: p.views || "—"
          }))
        }))
      );

      setCollaborations(
        colRes.items.map((col) => ({
          id: col.id,
          campaignId: col.campaignId,
          campaignTitle: c.title,
          creatorName: col.creator?.displayName || "Creator",
          creatorHandle: col.creator?.primaryHandle || "@creator",
          platform: col.selectedPlatform || "YOUTUBE",
          status: col.status,
          escrowLockedPaise: col.escrowLocked,
          daysVerified: col.daysVerified,
          contractedDays: col.contractedDays,
          verifiedClicks: col.verifiedClicks,
          conversions: col.conversions,
          trackingSlug: col.trackingSlug || "",
          livePostUrl: col.livePostUrl,
          breachReason: col.breach?.reason ?? undefined,
          drafts: []
        }))
      );

      if (anaRes?.summary) {
        setAnalyticsSummary(anaRes.summary);
      }
      if (tsRes?.series && tsRes.series.length > 0) {
        setAnalyticsSeries(
          tsRes.series.map((pt) => ({
            day: pt.date.slice(5),
            clicks: pt.uniqueClicks,
            conversions: 0
          }))
        );
      }
    } catch {
      // Retain sample fallback when unauthenticated
    }
  }, [campaignId]);

  useEffect(() => {
    void loadCommandCenter();
  }, [loadCommandCenter]);

  const lockPerCreatorPaise =
    campaign.payoutPerCreatorPaise + campaign.maxBonusPerCreatorPaise;

  const handleAcceptApplicant = async (app: ApplicantRecord) => {
    if (app.status === "ACCEPTED") return;
    if (/^[a-f0-9]{24}$/i.test(app.collabId)) {
      try {
        await apiPost(`/api/v1/collaborations/${encodeURIComponent(app.collabId)}/accept`);
        await loadCommandCenter();
        if (selectedApplicant?.collabId === app.collabId) {
          setSelectedApplicant({ ...app, status: "ACCEPTED" });
        }
        showToast(`Accepted ${app.name}. Locked ${formatINR(lockPerCreatorPaise)} in Escrow Vault.`);
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Could not accept applicant.");
        return;
      }
    }

    setApplicants((prev) =>
      prev.map((a) => (a.id === app.id ? { ...a, status: "ACCEPTED" } : a))
    );
    setCampaign((prev) => ({
      ...prev,
      slotsFilled: Math.min(prev.slots, prev.slotsFilled + 1),
      budgetCommittedPaise: prev.budgetCommittedPaise + lockPerCreatorPaise
    }));
    setCollaborations((prev) => [
      {
        id: `collab-new-${app.id}`,
        campaignId: campaign.id,
        campaignTitle: campaign.title,
        creatorName: app.name,
        creatorHandle: app.handle,
        platform: app.platform,
        status: "ACCEPTED",
        escrowLockedPaise: lockPerCreatorPaise,
        daysVerified: 0,
        contractedDays: campaign.liveDurationDays,
        verifiedClicks: 0,
        conversions: 0,
        trackingSlug: `${campaign.code.toLowerCase()}-${app.handle.replace("@", "").slice(0, 8)}`,
        drafts: []
      },
      ...prev
    ]);
    if (selectedApplicant?.id === app.id) {
      setSelectedApplicant({ ...app, status: "ACCEPTED" });
    }
    showToast(`Accepted ${app.name}. Locked ${formatINR(lockPerCreatorPaise)} in Escrow Vault.`);
  };

  const handleRejectApplicant = async (app: ApplicantRecord) => {
    if (app.status === "REJECTED") return;
    if (/^[a-f0-9]{24}$/i.test(app.collabId)) {
      try {
        await apiPost(`/api/v1/collaborations/${encodeURIComponent(app.collabId)}/reject`);
        await loadCommandCenter();
        if (selectedApplicant?.collabId === app.collabId) {
          setSelectedApplicant({ ...app, status: "REJECTED" });
        }
        showToast(`Application from ${app.name} marked REJECTED.`);
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Could not reject applicant.");
        return;
      }
    }

    setApplicants((prev) =>
      prev.map((a) => (a.id === app.id ? { ...a, status: "REJECTED" } : a))
    );
    if (selectedApplicant?.id === app.id) {
      setSelectedApplicant({ ...app, status: "REJECTED" });
    }
    showToast(`Application from ${app.name} marked REJECTED.`);
  };

  const filteredApplicants = applicants.filter((a) => {
    const matchTier = tierFilter === "ALL" || a.followerTier === tierFilter;
    const matchStatus = statusFilter === "ALL" || a.status === statusFilter;
    const matchRel = a.reliabilityScore >= minReliability;
    return matchTier && matchStatus && matchRel;
  });

  const totalClicks =
    analyticsSummary?.totalVerifiedClicks ??
    collaborations.reduce((acc, c) => acc + c.verifiedClicks, 0);
  const totalConversions =
    analyticsSummary?.totalConversions ??
    collaborations.reduce((acc, c) => acc + c.conversions, 0);
  const totalCommitted = collaborations.reduce((acc, c) => acc + c.escrowLockedPaise, 0) || campaign.budgetCommittedPaise;
  const blendedCpc =
    analyticsSummary !== null
      ? analyticsSummary.blendedCpcPaise / 100
      : totalClicks > 0
      ? totalCommitted / 100 / totalClicks
      : 0;
  const maxDayClicks = Math.max(...analyticsSeries.map((d) => d.clicks), 1);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#5E1015] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Back Link + Command Header */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/brand/campaigns"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#5E1015] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Campaign Portfolio</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/brand/campaigns/new?edit=${campaign.id}`}
              className="px-3.5 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-[#1C1715] font-mono font-bold text-xs hover:bg-[#FFFDF9] flex items-center gap-1.5 shadow-retro-sm"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Campaign</span>
            </Link>
            {campaign.status === "DRAFT" ? (
              <button
                onClick={async () => {
                  if (/^[a-f0-9]{24}$/i.test(campaign.id)) {
                    await apiPost(`/api/v1/campaigns/${encodeURIComponent(campaign.id)}/publish`).catch(
                      () => undefined
                    );
                  }
                  setCampaign((p) => ({ ...p, status: "OPEN" }));
                  showToast("Campaign published (DRAFT → OPEN).");
                }}
                className="px-4 py-2 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs flex items-center gap-1.5 shadow-retro-sm"
              >
                <Rocket className="w-3.5 h-3.5 text-emerald-300" />
                <span>Publish</span>
              </button>
            ) : campaign.status === "OPEN" ? (
              <button
                onClick={async () => {
                  if (/^[a-f0-9]{24}$/i.test(campaign.id)) {
                    await apiPost(`/api/v1/campaigns/${encodeURIComponent(campaign.id)}/close`).catch(
                      () => undefined
                    );
                  }
                  setCampaign((p) => ({ ...p, status: "ACTIVE" }));
                  showToast("Applications closed (OPEN → ACTIVE).");
                }}
                className="px-4 py-2 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs flex items-center gap-1.5 shadow-retro-sm"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Close Applications</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold bg-[#5E1015] text-[#FAF6EE] px-2.5 py-0.5 rounded">
                [{campaign.code}]
              </span>
              <span className="text-xs font-mono font-bold bg-[#E8F1EC] text-[#173020] border border-[#173020]/30 px-2.5 py-0.5 rounded-full">
                [{campaign.status}]
              </span>
              <span className="text-xs font-mono text-[#766E6A]">
                {campaign.productCategory} · {campaign.liveDurationDays}-day verification
              </span>
            </div>
            <h2 className="font-instrument text-4xl sm:text-5xl text-[#1C1715] tracking-tight">
              {campaign.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#453E3B] font-sans">
              Target: {campaign.targetAudience}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
              <p className="text-[10px] font-mono text-[#766E6A]">SLOTS</p>
              <p className="font-newsreader font-bold text-2xl text-[#1C1715]">
                {campaign.slotsFilled}/{campaign.slots}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
              <p className="text-[10px] font-mono text-[#766E6A]">COMMITTED</p>
              <p className="font-newsreader font-bold text-2xl text-[#142B1D]">
                {formatINR(campaign.budgetCommittedPaise)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
              <p className="text-[10px] font-mono text-[#766E6A]">CLICKS</p>
              <p className="font-newsreader font-bold text-2xl text-[#5E1015]">
                {totalClicks.toLocaleString("en-IN")}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Command Center Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#1C1715]/15 font-mono text-xs">
          {(
            [
              { key: "BRIEF", label: "Brief", icon: FileText },
              { key: "APPLICANTS", label: `Applicants (${applicants.length})`, icon: Users },
              { key: "COLLABORATIONS", label: `Collaborations (${collaborations.length})`, icon: Video },
              { key: "ANALYTICS", label: "Analytics & ROI", icon: BarChart3 }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`px-4 py-2 rounded-xl border-2 font-bold transition-all flex items-center gap-2 ${
                  isActive
                    ? "bg-[#5E1015] text-[#FAF6EE] border-[#1C1715] shadow-retro-sm"
                    : "bg-[#FAF6EE] text-[#453E3B] border-transparent hover:border-[#1C1715]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: BRIEF */}
      {activeTab === "BRIEF" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <h3 className="font-instrument text-3xl text-[#1C1715] border-b border-[#1C1715]/15 pb-3">
              Campaign Brief &amp; Talking Points
            </h3>
            <div className="space-y-2 text-sm font-sans text-[#453E3B] leading-relaxed">
              {campaign.briefMarkdown.split("\n").map((line, i) => {
                if (line.startsWith("## ")) {
                  return (
                    <h4 key={i} className="font-instrument text-2xl text-[#5E1015] pt-2">
                      {line.replace("## ", "")}
                    </h4>
                  );
                }
                if (line.startsWith("### ")) {
                  return (
                    <h5 key={i} className="font-mono font-bold text-xs uppercase text-[#173020] pt-2">
                      {line.replace("### ", "")}
                    </h5>
                  );
                }
                if (line.startsWith("- ")) {
                  return (
                    <p key={i} className="pl-3">
                      • {line.replace("- ", "")}
                    </p>
                  );
                }
                return <p key={i}>{line}</p>;
              })}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
              <h4 className="font-instrument text-2xl text-[#1C1715]">Deliverables &amp; Tags</h4>
              <div className="space-y-2 text-xs font-mono">
                {campaign.deliverables.map((d, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-[#FAF6EE] border border-[#1C1715]/15 flex justify-between font-bold"
                  >
                    <span>{d.type}</span>
                    <span>{d.count}x Required</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 space-y-2">
                <p className="text-[11px] font-mono font-bold text-[#766E6A]">
                  MANDATORY MENTIONS &amp; HASHTAGS
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[...campaign.requiredTags.mentions, ...campaign.requiredTags.hashtags].map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-mono font-bold bg-[#E8F1EC] text-[#173020] border border-[#173020]/25 px-2.5 py-0.5 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-[#1C1715]/15 text-xs font-mono space-y-1.5">
                <p className="text-[#766E6A]">Target Landing Page:</p>
                <a
                  href={campaign.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5E1015] font-bold hover:underline flex items-center gap-1 break-all"
                >
                  <span>{campaign.targetUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APPLICANTS */}
      {activeTab === "APPLICANTS" && (
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5">
          {/* Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#1C1715]">
            <div>
              <h3 className="font-instrument text-3xl text-[#1C1715]">Applicant Screening</h3>
              <p className="text-xs font-mono text-[#766E6A]">
                Click any creator row to inspect their Media Kit, Audience Demographics &amp; Pitch
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <StyledSelect
                ariaLabel="Filter by follower tier"
                variant="retro"
                className="min-w-[155px]"
                value={tierFilter}
                onChange={(val) => setTierFilter(val as "ALL" | "NANO" | "MICRO" | "MID")}
                options={[
                  { value: "ALL", label: "All Tiers" },
                  { value: "NANO", label: "NANO (<10k)" },
                  { value: "MICRO", label: "MICRO (10k–50k)" },
                  { value: "MID", label: "MID (50k–100k)" }
                ]}
              />

              <StyledSelect
                ariaLabel="Filter by application status"
                variant="retro"
                className="min-w-[140px]"
                value={statusFilter}
                onChange={(val) =>
                  setStatusFilter(val as "ALL" | "APPLIED" | "ACCEPTED" | "REJECTED")
                }
                options={[
                  { value: "ALL", label: "All Statuses" },
                  { value: "APPLIED", label: "APPLIED" },
                  { value: "ACCEPTED", label: "ACCEPTED" },
                  { value: "REJECTED", label: "REJECTED" }
                ]}
              />

              <StyledSelect
                ariaLabel="Filter by minimum reliability score"
                variant="retro"
                align="right"
                className="min-w-[165px]"
                value={String(minReliability)}
                onChange={(val) => setMinReliability(Number(val))}
                options={[
                  { value: "0", label: "Any Reliability" },
                  { value: "80", label: "Reliability ≥ 80" },
                  { value: "90", label: "Reliability ≥ 90" },
                  { value: "95", label: "Reliability ≥ 95" }
                ]}
              />
            </div>
          </div>

          {/* Applicants Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#1C1715] text-[11px] font-mono uppercase text-[#766E6A]">
                  <th className="py-3 pr-4">Creator</th>
                  <th className="py-3 px-4">Tier &amp; Followers</th>
                  <th className="py-3 px-4">Engagement</th>
                  <th className="py-3 px-4">Reliability</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1715]/10 text-xs">
                {filteredApplicants.map((app) => (
                  <tr
                    key={app.id}
                    onClick={() => setSelectedApplicant(app)}
                    className="hover:bg-[#FAF6EE] transition-colors cursor-pointer"
                  >
                    <td className="py-4 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs flex items-center justify-center border border-[#1C1715] shrink-0">
                          {app.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </div>
                        <div>
                          <p className="font-bold text-sm text-[#1C1715]">{app.name}</p>
                          <p className="font-mono text-[11px] text-[#766E6A]">
                            {app.handle} · {app.platform} · {app.niche}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 font-mono">
                      <span className="font-bold text-[#1C1715]">
                        {(app.followerCount / 1000).toFixed(1)}k
                      </span>{" "}
                      <span className="text-[10px] bg-[#FAF6EE] border border-[#1C1715]/25 px-1.5 py-0.5 rounded">
                        {app.followerTier}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-mono font-bold text-[#173020]">
                      {app.engagementRate}%
                    </td>
                    <td className="py-4 px-4 font-mono">
                      <span className="px-2 py-0.5 rounded-full bg-[#E8F1EC] text-[#173020] font-bold border border-[#173020]/25">
                        {app.reliabilityScore}/100
                      </span>
                    </td>
                    <td className="py-4 px-4 font-mono">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          app.status === "ACCEPTED"
                            ? "bg-[#E8F1EC] text-[#173020]"
                            : app.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-[#FFF4DD] text-[#B8780E]"
                        }`}
                      >
                        [{app.status}]
                      </span>
                    </td>
                    <td
                      className="py-4 pl-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        {app.status === "APPLIED" ? (
                          <>
                            <button
                              onClick={() => handleAcceptApplicant(app)}
                              className="px-3 py-1.5 rounded-lg border border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-[11px] hover:bg-[#0F2217]"
                            >
                              Accept &amp; Lock
                            </button>
                            <button
                              onClick={() => handleRejectApplicant(app)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#1C1715] bg-[#FAF6EE] text-[#5E1015] font-mono font-bold text-[11px] hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => setSelectedApplicant(app)}
                            className="px-3 py-1.5 rounded-lg border border-[#1C1715]/30 bg-[#FFFDF9] font-mono font-bold text-[11px] hover:border-[#1C1715]"
                          >
                            View Media Kit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: COLLABORATIONS */}
      {activeTab === "COLLABORATIONS" && (
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-4">
          <div className="border-b-2 border-[#1C1715] pb-3 flex items-center justify-between">
            <div>
              <h3 className="font-instrument text-3xl text-[#1C1715]">Active Collaborations</h3>
              <p className="text-xs font-mono text-[#766E6A]">
                State machine progress, daily post verification, and direct Video Review links
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {collaborations.map((col) => (
              <div
                key={col.id}
                className="p-4 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1C1715]">
                      {col.creatorName} ({col.creatorHandle})
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                        col.status === "BREACHED"
                          ? "bg-rose-50 text-rose-700 border-rose-300"
                          : col.status === "COMPLETED"
                          ? "bg-[#173020] text-[#FAF6EE] border-[#1C1715]"
                          : col.status === "DRAFT_SUBMITTED"
                          ? "bg-[#FFF4DD] text-[#B8780E] border-[#EAA023]"
                          : "bg-[#E8F1EC] text-[#173020] border-[#173020]/30"
                      }`}
                    >
                      [{col.status}]
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#766E6A]">
                    Escrow Locked: <strong className="text-[#142B1D]">{formatINR(col.escrowLockedPaise)}</strong> ·
                    Days Verified: <strong>{col.daysVerified}/{col.contractedDays}</strong> ·
                    Clicks: <strong>{col.verifiedClicks.toLocaleString("en-IN")}</strong>
                  </p>
                  {col.breachReason && (
                    <p className="text-xs font-sans text-rose-700 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{col.breachReason}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/brand/collaborations/${col.id}/review`}
                    className="px-4 py-2 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#490C10] flex items-center gap-1.5 shadow-retro-sm"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>
                      {col.status === "DRAFT_SUBMITTED" ? "Review Draft" : "Open Studio"}
                    </span>
                  </Link>
                  {col.livePostUrl && (
                    <a
                      href={col.livePostUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] text-[#1C1715] font-mono font-bold text-xs hover:bg-[#FAF6EE] flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Post</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ANALYTICS */}
      {activeTab === "ANALYTICS" && (
        <div className="space-y-6">
          {/* ROI Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
              <p className="text-[11px] font-mono font-bold text-[#766E6A]">[VERIFIED_CLICKS]</p>
              <p className="font-newsreader font-bold text-4xl text-[#1C1715] mt-1">
                {totalClicks.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] font-mono text-[#173020] mt-1">98.4% Non-Bot Unique</p>
            </div>
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
              <p className="text-[11px] font-mono font-bold text-[#766E6A]">[CONVERSIONS]</p>
              <p className="font-newsreader font-bold text-4xl text-[#173020] mt-1">
                {totalConversions}
              </p>
              <p className="text-[11px] font-mono text-[#766E6A] mt-1">Postback attributed</p>
            </div>
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
              <p className="text-[11px] font-mono font-bold text-[#766E6A]">[BLENDED_CPC]</p>
              <p className="font-newsreader font-bold text-4xl text-[#5E1015] mt-1">
                ₹{blendedCpc.toFixed(2)}
              </p>
              <p className="text-[11px] font-mono text-[#766E6A] mt-1">Committed / Verified clicks</p>
            </div>
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro">
              <p className="text-[11px] font-mono font-bold text-[#766E6A]">[EST_ROAS]</p>
              <p className="font-newsreader font-bold text-4xl text-[#142B1D] mt-1">3.8x</p>
              <p className="text-[11px] font-mono text-[#173020] mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> Verified attribution
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Clicks Over Time */}
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-instrument text-2xl text-[#1C1715]">Clicks Over Time</h4>
                <span className="text-[10px] font-mono font-bold bg-[#E8F1EC] text-[#173020] px-2 py-0.5 rounded">
                  [DAILY_REDIS_FLUSH]
                </span>
              </div>
              <div className="h-52 flex items-end gap-3 pt-6 px-2 border-b-2 border-[#1C1715]">
                {analyticsSeries.map((d) => {
                  const pct = Math.round((d.clicks / maxDayClicks) * 100);
                  return (
                    <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-mono font-bold text-[#1C1715]">
                        {d.clicks}
                      </span>
                      <div
                        className="w-full rounded-t-lg border-2 border-[#1C1715] bg-[#5E1015] hover:bg-[#EAA023] transition-colors"
                        style={{ height: `${Math.max(12, pct)}%` }}
                      />
                      <span className="text-[10px] font-mono text-[#766E6A] pb-1">{d.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Clicks by Creator */}
            <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-instrument text-2xl text-[#1C1715]">Clicks by Creator</h4>
                <span className="text-[10px] font-mono font-bold bg-[#FAF6EE] border border-[#1C1715]/25 px-2 py-0.5 rounded">
                  [BY_SLUG]
                </span>
              </div>
              <div className="space-y-4 pt-2">
                {collaborations.map((col) => {
                  const maxCreatorClicks = Math.max(
                    ...collaborations.map((c) => c.verifiedClicks),
                    1
                  );
                  const wPct = Math.round((col.verifiedClicks / maxCreatorClicks) * 100);
                  return (
                    <div key={col.id} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="font-bold text-[#1C1715]">{col.creatorName}</span>
                        <span className="text-[#173020] font-bold">
                          {col.verifiedClicks.toLocaleString("en-IN")} clicks · {col.conversions} conv
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-[#FAF6EE] border border-[#1C1715] overflow-hidden">
                        <div
                          className="h-full bg-[#173020]"
                          style={{ width: `${Math.max(4, wPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER APPLICANT MEDIA KIT DRAWER */}
      {selectedApplicant && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1715]/55 backdrop-blur-xs flex justify-end"
          onClick={() => setSelectedApplicant(null)}
        >
          <div
            className="w-full max-w-lg bg-[#FFFDF9] border-l-2 border-[#1C1715] h-full overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#1C1715]">
              <div>
                <span className="text-[10px] font-mono font-bold bg-[#E8F1EC] text-[#173020] px-2 py-0.5 rounded">
                  [MEDIA_KIT · {selectedApplicant.followerTier}]
                </span>
                <h3 className="font-instrument text-4xl text-[#1C1715] mt-1">
                  {selectedApplicant.name}
                </h3>
                <p className="font-mono text-xs text-[#5E1015] font-bold">
                  {selectedApplicant.handle} · {selectedApplicant.platform}
                </p>
              </div>
              <button
                onClick={() => setSelectedApplicant(null)}
                className="p-2 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] hover:bg-[#F8ECEE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm font-sans text-[#453E3B] leading-relaxed">
              {selectedApplicant.bio}
            </p>

            {/* Creator Pitch */}
            <div className="p-4 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] space-y-1.5">
              <p className="text-[11px] font-mono font-bold text-[#5E1015]">[CREATOR_PITCH]</p>
              <p className="text-xs font-sans text-[#1C1715] italic">
                &ldquo;{selectedApplicant.pitch}&rdquo;
              </p>
            </div>

            {/* Reliability Breakdown */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#1C1715]">
                  Reliability Score Breakdown
                </span>
                <span className="text-xs font-mono font-bold bg-[#173020] text-[#FAF6EE] px-2.5 py-0.5 rounded-full">
                  {selectedApplicant.reliabilityScore}/100
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
                  <p className="font-bold text-lg text-[#173020]">
                    {selectedApplicant.stats.completed}
                  </p>
                  <p className="text-[10px] text-[#766E6A]">Completed</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
                  <p className="font-bold text-lg text-[#1C1715]">
                    {selectedApplicant.stats.onTimeDrafts}/{selectedApplicant.stats.totalDrafts}
                  </p>
                  <p className="text-[10px] text-[#766E6A]">On-Time Drafts</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
                  <p className="font-bold text-lg text-rose-700">
                    {selectedApplicant.stats.breached}
                  </p>
                  <p className="text-[10px] text-[#766E6A]">Breaches</p>
                </div>
              </div>
            </div>

            {/* Audience Demographics */}
            <div className="space-y-2 text-xs font-mono bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/20">
              <p className="font-bold text-[#1C1715] uppercase">[AUDIENCE_DEMOGRAPHICS]</p>
              <p className="text-[#453E3B]">
                Top Cities: <strong>{selectedApplicant.audience.topCities.join(", ")}</strong>
              </p>
              <p className="text-[#453E3B]">
                Age Split: <strong>{selectedApplicant.audience.ageSplit}</strong>
              </p>
              <p className="text-[#453E3B]">
                Gender: <strong>{selectedApplicant.audience.genderSplit}</strong>
              </p>
            </div>

            {/* Portfolio */}
            <div className="space-y-2">
              <p className="text-xs font-mono font-bold text-[#1C1715]">[RECENT_PORTFOLIO]</p>
              {selectedApplicant.portfolio.map((item, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl border border-[#1C1715]/25 bg-[#FFFDF9] flex items-center justify-between text-xs font-mono"
                >
                  <div>
                    <p className="font-bold text-[#1C1715]">{item.title}</p>
                    <p className="text-[10px] text-[#766E6A]">{item.platform}</p>
                  </div>
                  <span className="font-bold text-[#5E1015]">{item.views} views</span>
                </div>
              ))}
            </div>

            {/* Drawer Actions */}
            {selectedApplicant.status === "APPLIED" && (
              <div className="pt-4 border-t-2 border-[#1C1715] flex items-center gap-3">
                <button
                  onClick={() => handleAcceptApplicant(selectedApplicant)}
                  className="retro-btn flex-1 py-3 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs flex items-center justify-center gap-2 shadow-retro"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Accept &amp; Lock {formatINR(lockPerCreatorPaise)}</span>
                </button>
                <button
                  onClick={() => handleRejectApplicant(selectedApplicant)}
                  className="retro-btn px-4 py-3 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-[#5E1015] font-mono font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
