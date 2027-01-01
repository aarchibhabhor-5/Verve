"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import StyledSelect from "@/components/ui/StyledSelect";
import {
  apiGet,
  apiPost,
  ApiError,
  IS_DEMO_MODE,
  uploadPresignedFile
} from "@/lib/apiClient";
import { subscribeRealtime } from "@/lib/socketClient";
import {
  INITIAL_CREATOR_DEALS,
  INITIAL_STUDIO_DRAFTS,
  INITIAL_AUDIT_LOGS,
  CreatorDealRecord,
  StudioDraftVersion,
  ComplianceAuditLog,
  formatINR
} from "@/lib/creatorMockData";

interface StudioDraftWithMedia extends StudioDraftVersion {
  previewUrl?: string;
}

interface BackendCollabItem {
  id: string;
  campaignId: string;
  status: CreatorDealRecord["status"];
  milestoneLabel: string;
  escrowLocked: number;
  selectedPlatform: string;
  daysVerified: number;
  contractedDays: number;
  verifiedClicks: number;
  trackingSlug?: string;
  livePostUrl?: string;
  campaign?: {
    id: string;
    title: string;
    brandName?: string;
    payoutPerCreator?: number;
    cpcRate?: number;
    maxBonusPerCreator?: number;
    compensationType?: "FIXED" | "AFFILIATE_CPC" | "BARTER_CASH";
    requiredTags?: { mentions: string[]; hashtags: string[] };
  } | null;
  organization?: { name: string } | null;
  drafts?: Array<{
    version: number;
    uploadedAt: string;
    durationSec?: number;
    fps?: number;
    processingStatus: string;
    decision: string;
    previewUrl?: string;
    comments?: Array<{
      _id?: string;
      id?: string;
      timestampSec: number;
      authorName: string;
      authorRole: string;
      text: string;
      resolved: boolean;
    }>;
  }>;
  verificationLogs?: Array<{
    checkedAt: string;
    dayNumber: number;
    outcome: string;
    captionMatched: boolean;
    httpStatus: number;
    detail: string;
  }>;
}
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Film,
  Link2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  UploadCloud,
  AlertTriangle,
  Globe,
  ShieldCheck,
  Sparkles
} from "lucide-react";

const MILESTONES = [
  "Escrow Locked",
  "Draft Review",
  "Approved to Post",
  "Live Watchdog",
  "Payout Released"
];

function getActiveStepIndex(status: string): number {
  if (status === "COMPLETED" || status === "RELEASED") return 4;
  if (status === "LIVE_MONITORING") return 3;
  if (status === "APPROVED_TO_POST") return 2;
  return 1;
}

function formatTimecode(sec: number, fps = 30): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const frames = Math.floor((sec % 1) * fps);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(frames).padStart(2, "0")}`;
}

export default function CreatorCollaborationStudioPage() {
  const params = useParams();
  const router = useRouter();
  const rawSlug = params?.slug;
  const collabId = Array.isArray(rawSlug) ? rawSlug[1] : undefined;

  const baseDeal =
    INITIAL_CREATOR_DEALS.find((d) => d.collabId === collabId) || INITIAL_CREATOR_DEALS[0];

  const [allDeals, setAllDeals] = useState<CreatorDealRecord[]>(INITIAL_CREATOR_DEALS);
  const [deal, setDeal] = useState<CreatorDealRecord>(baseDeal);
  const [drafts, setDrafts] = useState<StudioDraftWithMedia[]>(
    INITIAL_STUDIO_DRAFTS[baseDeal.collabId] || [
      {
        version: 1,
        uploadedAt: "2 days ago",
        durationSec: 40,
        fps: 30,
        status: baseDeal.status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "APPROVED",
        comments: []
      }
    ]
  );
  const [activeVersion, setActiveVersion] = useState<number>(drafts[drafts.length - 1]?.version || 1);

  const activeDraft = drafts.find((v) => v.version === activeVersion) || drafts[0];
  const [currentSec, setCurrentSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);

  const [trackingUrl, setTrackingUrl] = useState(
    baseDeal.trackingShortUrl || `https://vrv.io/go/aarchi-${baseDeal.collabId}`
  );
  const [customUtmUrl, setCustomUtmUrl] = useState<string | null>(null);
  const [trackingGenerated, setTrackingGenerated] = useState(Boolean(baseDeal.trackingShortUrl));
  const [copiedUrlType, setCopiedUrlType] = useState<"short" | "utm" | null>(null);

  const [livePostInput, setLivePostInput] = useState(baseDeal.livePostUrl || "");
  const [livePostError, setLivePostError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<ComplianceAuditLog[]>(
    INITIAL_AUDIT_LOGS[baseDeal.collabId] || []
  );
  const [requiredMentionHint, setRequiredMentionHint] = useState("@skincareco #ad");
  const [actionBusy, setActionBusy] = useState(false);

  const applyBackendCollab = useCallback((col: BackendCollabItem) => {
    const brandName = col.organization?.name || col.campaign?.brandName || "Verified Brand";
    const mentions = col.campaign?.requiredTags?.mentions ?? [];
    const hashtags = col.campaign?.requiredTags?.hashtags ?? ["#ad"];
    setRequiredMentionHint([...mentions, ...hashtags].join(" ") || "#ad");

    const mappedDeal: CreatorDealRecord = {
      id: col.id,
      collabId: col.id,
      campaignId: col.campaignId,
      brandName,
      campaignTitle: col.campaign?.title || "Campaign Collaboration",
      deliverableSummary: `${col.selectedPlatform} · ${col.milestoneLabel}`,
      status: col.status,
      compensationType:
        col.campaign?.compensationType === "AFFILIATE_CPC" ? "AFFILIATE_CPC" : "FIXED",
      basePayoutPaise: col.campaign?.payoutPerCreator ?? col.escrowLocked,
      cpcRatePaise: col.campaign?.cpcRate ?? 0,
      earnedBonusPaise: Math.min(
        col.campaign?.maxBonusPerCreator ?? 0,
        (col.verifiedClicks ?? 0) * (col.campaign?.cpcRate ?? 0)
      ),
      maxBonusPaise: col.campaign?.maxBonusPerCreator ?? 0,
      uniqueClicks: col.verifiedClicks ?? 0,
      requiredLiveDays: col.contractedDays,
      verifiedDaysCount: col.daysVerified,
      nextAuditIn:
        col.status === "LIVE_MONITORING"
          ? `Day ${col.daysVerified}/${col.contractedDays} verified`
          : col.milestoneLabel,
      draftVersionCount: col.drafts?.length ?? 0,
      revisionPins: [],
      trackingShortUrl: col.trackingSlug
        ? `${window.location.origin}/c/${col.trackingSlug}`
        : undefined,
      livePostUrl: col.livePostUrl,
      tdsAmountPaise: Math.round(col.escrowLocked * 0.1),
      netPayoutPaise: Math.round(col.escrowLocked * 0.9)
    };
    setDeal(mappedDeal);

    const mappedDrafts: StudioDraftWithMedia[] =
      col.drafts && col.drafts.length > 0
        ? col.drafts.map((d) => ({
            version: d.version,
            uploadedAt: new Date(d.uploadedAt).toLocaleDateString("en-IN"),
            durationSec: d.durationSec || 40,
            fps: d.fps || 30,
            previewUrl: d.previewUrl,
            status:
              d.decision === "APPROVED"
                ? "APPROVED"
                : d.decision === "CHANGES_REQUESTED"
                ? "CHANGES_REQUESTED"
                : "PENDING_REVIEW",
            comments: (d.comments ?? []).map((cm, idx) => ({
              id: cm._id || cm.id || `pin-${idx}`,
              timestampSec: cm.timestampSec,
              timecode: formatTimecode(cm.timestampSec, d.fps || 30),
              author: cm.authorName,
              role: cm.authorRole,
              text: cm.text,
              resolved: cm.resolved
            }))
          }))
        : [
            {
              version: 1,
              uploadedAt: "Awaiting Upload",
              durationSec: 40,
              fps: 30,
              status: "PENDING_REVIEW",
              comments: []
            }
          ];

    setDrafts(mappedDrafts);
    setActiveVersion(mappedDrafts[mappedDrafts.length - 1]!.version);
    setTrackingGenerated(Boolean(col.trackingSlug));
    if (col.trackingSlug) {
      setTrackingUrl(`${window.location.origin}/c/${col.trackingSlug}`);
    }
    setLivePostInput(col.livePostUrl || "");
    setLivePostError(null);

    setAuditLogs(
      (col.verificationLogs ?? []).map((log, i) => ({
        id: `vlog-${i}`,
        dayLabel: `Day ${log.dayNumber} Verification`,
        timestamp: new Date(log.checkedAt).toLocaleString("en-IN"),
        httpStatus: `HTTP ${log.httpStatus} · ${log.outcome}`,
        checksPassed: [
          log.captionMatched ? "Required tags & #ad matched" : "Disclosure alert",
          log.detail
        ],
        passed: log.outcome === "OK"
      }))
    );
  }, []);

  const loadStudio = useCallback(async () => {
    try {
      const listRes = await apiGet<{ items: BackendCollabItem[] }>(
        "/api/v1/creator/collaborations?limit=50"
      );
      if (Array.isArray(listRes.items) && listRes.items.length > 0) {
        const listMapped: CreatorDealRecord[] = listRes.items.map((item) => ({
          id: item.id,
          collabId: item.id,
          campaignId: item.campaignId,
          brandName: item.organization?.name || item.campaign?.brandName || "Verified Brand",
          campaignTitle: item.campaign?.title || "Campaign",
          deliverableSummary: item.milestoneLabel,
          status: item.status,
          compensationType:
            item.campaign?.compensationType === "AFFILIATE_CPC" ? "AFFILIATE_CPC" : "FIXED",
          basePayoutPaise: item.campaign?.payoutPerCreator ?? item.escrowLocked,
          cpcRatePaise: item.campaign?.cpcRate ?? 0,
          earnedBonusPaise: 0,
          maxBonusPaise: item.campaign?.maxBonusPerCreator ?? 0,
          uniqueClicks: item.verifiedClicks ?? 0,
          requiredLiveDays: item.contractedDays,
          verifiedDaysCount: item.daysVerified,
          nextAuditIn: item.milestoneLabel,
          draftVersionCount: item.drafts?.length ?? 0,
          revisionPins: [],
          tdsAmountPaise: Math.round(item.escrowLocked * 0.1),
          netPayoutPaise: Math.round(item.escrowLocked * 0.9)
        }));
        setAllDeals(listMapped);

        const targetId =
          collabId && /^[a-f0-9]{24}$/i.test(collabId) ? collabId : listRes.items[0]!.id;
        const detail = await apiGet<BackendCollabItem>(
          `/api/v1/collaborations/${encodeURIComponent(targetId)}`
        );
        applyBackendCollab(detail);
        return;
      }
    } catch {
      // Unauthenticated preview falls back cleanly
    }

    const matched =
      INITIAL_CREATOR_DEALS.find((d) => d.collabId === collabId) || INITIAL_CREATOR_DEALS[0];
    const nextDrafts: StudioDraftVersion[] = INITIAL_STUDIO_DRAFTS[matched.collabId] || [
      {
        version: 1,
        uploadedAt: "2 days ago",
        durationSec: 40,
        fps: 30,
        status: matched.status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "APPROVED",
        comments: []
      }
    ];
    setDeal(matched);
    setDrafts(nextDrafts);
    setActiveVersion(nextDrafts[nextDrafts.length - 1]?.version || 1);
    setCurrentSec(0);
    setIsPlaying(false);
    setTrackingUrl(matched.trackingShortUrl || `https://vrv.io/go/aarchi-${matched.collabId}`);
    setTrackingGenerated(Boolean(matched.trackingShortUrl));
    setLivePostInput(matched.livePostUrl || "");
    setLivePostError(null);
    setAuditLogs(INITIAL_AUDIT_LOGS[matched.collabId] || []);
  }, [collabId, applyBackendCollab]);

  useEffect(() => {
    void loadStudio();
    const unsub = subscribeRealtime((eventName, payload) => {
      if (
        (eventName === "draft.processed" ||
          eventName === "collaboration.updated" ||
          eventName === "verification.checked" ||
          eventName === "breach.detected") &&
        (!payload.collaborationId || payload.collaborationId === deal.collabId)
      ) {
        void loadStudio();
      }
    });
    return unsub;
  }, [loadStudio, deal.collabId]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      void vid.play().catch(() => undefined);
    } else {
      vid.pause();
      if (Math.abs(vid.currentTime - currentSec) > 0.04) {
        vid.currentTime = currentSec;
      }
    }
  }, [isPlaying, currentSec]);

  const utmUrl =
    customUtmUrl ||
    `https://brand.verve.in/p/${deal.campaignId}?utm_source=verve&utm_medium=creator&utm_campaign=${deal.collabId}`;
  const currentStepIdx = getActiveStepIndex(deal.status);

  const handleUploadDraft = async (file: File | null, fallbackName: string) => {
    setUploadFileName(file ? file.name : fallbackName);
    setUploadProgress(20);

    if (file && /^[a-f0-9]{24}$/i.test(deal.collabId)) {
      try {
        const presigned = await apiPost<{
          uploadUrl: string;
          version: number;
        }>(`/api/v1/collaborations/${encodeURIComponent(deal.collabId)}/drafts/upload-url`, {
          filename: file.name,
          contentType: "video/mp4",
          sizeBytes: Math.max(1, file.size)
        });
        setUploadProgress(55);
        await uploadPresignedFile({ uploadUrl: presigned.uploadUrl, file });
        setUploadProgress(85);
        await apiPost(
          `/api/v1/collaborations/${encodeURIComponent(deal.collabId)}/drafts/${presigned.version}/complete`
        );
        setUploadProgress(100);
        await loadStudio();
        setTimeout(() => setUploadProgress(null), 500);
        return;
      } catch (err) {
        setUploadProgress(null);
        setLivePostError(err instanceof ApiError ? err.message : "Failed to upload draft video.");
        return;
      }
    }

    const timer = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev === null) {
          clearInterval(timer);
          return null;
        }
        if (prev >= 100) {
          clearInterval(timer);
          const nextVer = drafts.length + 1;
          setDrafts((curr) => [
            ...curr,
            {
              version: nextVer,
              uploadedAt: "Just now",
              durationSec: 44,
              fps: 30,
              status: "PENDING_REVIEW",
              comments: []
            }
          ]);
          setActiveVersion(nextVer);
          setDeal((d) => ({ ...d, draftVersionCount: nextVer }));
          setTimeout(() => setUploadProgress(null), 600);
          return 100;
        }
        return prev + 25;
      });
    }, 220);
  };

  const handleGenerateTrackingLink = async () => {
    if (/^[a-f0-9]{24}$/i.test(deal.collabId)) {
      try {
        const res = await apiPost<{ shortUrl: string; utmUrl: string }>(
          `/api/v1/collaborations/${encodeURIComponent(deal.collabId)}/tracking-link`
        );
        setTrackingUrl(res.shortUrl);
        setCustomUtmUrl(res.utmUrl);
        setTrackingGenerated(true);
        return;
      } catch (err) {
        setLivePostError(err instanceof ApiError ? err.message : "Tracking link unavailable yet.");
        return;
      }
    }
    setTrackingGenerated(true);
  };

  const handleCopy = (val: string, kind: "short" | "utm") => {
    navigator.clipboard?.writeText(val);
    setCopiedUrlType(kind);
    setTimeout(() => setCopiedUrlType(null), 1600);
  };

  const handleSubmitLiveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = livePostInput.trim();
    if (/^[a-f0-9]{24}$/i.test(deal.collabId)) {
      setActionBusy(true);
      setLivePostError(null);
      try {
        await apiPost(
          `/api/v1/collaborations/${encodeURIComponent(deal.collabId)}/live-post`,
          { url: trimmed }
        );
        await loadStudio();
        return;
      } catch (err) {
        setLivePostError(err instanceof ApiError ? err.message : "Could not submit live post URL.");
        return;
      } finally {
        setActionBusy(false);
      }
    }

    if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be|instagram\.com)\//i.test(trimmed)) {
      setLivePostError("URL must be a public YouTube Short or Instagram Reel/Post link (https://...).");
      return;
    }
    setLivePostError(null);
    setDeal((d) => ({
      ...d,
      status: "LIVE_MONITORING",
      livePostUrl: trimmed,
      verifiedDaysCount: 1,
      nextAuditIn: "24h 00m (Day 2 Watchdog)"
    }));
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        dayLabel: "Initial Live Verification",
        timestamp: "Just now",
        httpStatus: "200 OK · Public URL Verified",
        checksPassed: ["#ad disclosure present", "Brand mention verified", "Tracking UTM reachable"],
        passed: true
      },
      ...prev
    ]);
  };

  const handleCreateDemoPostAndSubmit = async () => {
    if (!/^[a-f0-9]{24}$/i.test(deal.collabId)) return;
    setActionBusy(true);
    setLivePostError(null);
    try {
      const demo = await apiPost<{ post: { url: string } }>("/api/v1/demo/posts", {
        title: `${deal.campaignTitle} Creator Drop`,
        caption: `Verified launch review ${requiredMentionHint} ${trackingUrl}`
      });
      await apiPost(
        `/api/v1/collaborations/${encodeURIComponent(deal.collabId)}/live-post`,
        { url: demo.post.url }
      );
      await loadStudio();
    } catch (err) {
      setLivePostError(err instanceof ApiError ? err.message : "Demo post failed.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyDayNow = async () => {
    if (!/^[a-f0-9]{24}$/i.test(deal.collabId)) return;
    setActionBusy(true);
    try {
      await apiPost(`/api/v1/collaborations/${encodeURIComponent(deal.collabId)}/verify-now`);
      await loadStudio();
    } catch (err) {
      setLivePostError(err instanceof ApiError ? err.message : "Verification trigger failed.");
    } finally {
      setActionBusy(false);
    }
  };

  const stepFrame = (deltaFrames: number) => {
    const fps = activeDraft?.fps || 30;
    const duration = activeDraft?.durationSec || 45;
    setCurrentSec((s) => Math.max(0, Math.min(duration, s + deltaFrames / fps)));
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/creator/dashboard"
          className="clay-btn clay-btn-white inline-flex items-center gap-2 px-4 py-2 text-xs font-jetbrains font-bold text-[#1C1715]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Command Center</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
          <StyledSelect
            ariaLabel="Select active collaboration"
            variant="clay"
            align="right"
            value={deal.collabId}
            onChange={(val) => router.push(`/creator/collaborations/${val}`)}
            className="min-w-[230px]"
            buttonClassName="py-1.5"
            options={allDeals.map((d) => ({
              value: d.collabId,
              label: `${d.brandName} · ${d.campaignTitle}`
            }))}
          />
          <span className="px-3.5 py-1 rounded-full clay-btn-mint font-bold">
            {formatINR(deal.basePayoutPaise + deal.earnedBonusPaise)} Escrow
          </span>
        </div>
      </div>

      {/* Milestone Stepper Panel */}
      <div className="clay-card p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="font-jetbrains text-[11px] font-bold text-[#881A20]">
              SUBMISSION &amp; TRACKING STUDIO · {deal.deliverableSummary}
            </span>
            <h2 className="font-bricolage font-extrabold text-2xl sm:text-3xl text-[#1C1715] tracking-tight">
              {deal.campaignTitle}
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full clay-btn-sunny font-jetbrains text-xs font-bold whitespace-nowrap shrink-0">
            <Clock className="w-4 h-4 text-[#7A4900] shrink-0" />
            <span>
              Day {deal.verifiedDaysCount}/{deal.requiredLiveDays} · {deal.nextAuditIn}
            </span>
          </div>
        </div>

        {/* 5-Stage Toy Clay Milestone Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          {MILESTONES.map((step, idx) => {
            const done = idx < currentStepIdx;
            const current = idx === currentStepIdx;
            return (
              <div
                key={step}
                className={`p-3.5 text-xs font-jetbrains transition-all ${
                  done
                    ? "clay-card-mint text-white !rounded-[20px]"
                    : current
                    ? "clay-btn-plum text-white !rounded-[20px]"
                    : "clay-well text-[#766E6A] !rounded-[20px]"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-[10px]">STEP 0{idx + 1}</span>
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#D1FAE5]" />
                  ) : current ? (
                    <Sparkles className="w-3.5 h-3.5 text-[#EAA023]" />
                  ) : null}
                </div>
                <p className="font-spaceGrotesk font-bold text-xs">{step}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Video Review Player + Pinned Comments Workspace */}
      <div className="space-y-4">
        <CreatorSectionHeading title="Draft Review & Video Studio" />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Cols */}
          <div className="lg:col-span-2 clay-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-2xl clay-btn-coral flex items-center justify-center">
                  <Film className="w-4 h-4 text-white" />
                </span>
                <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">
                  Draft Preview · Version v{activeDraft.version}
                </h4>
              </div>

              <div className="flex items-center gap-1.5 clay-well p-1.5 rounded-full font-jetbrains text-[11px]">
                {drafts.map((ver) => (
                  <button
                    key={ver.version}
                    type="button"
                    onClick={() => {
                      setActiveVersion(ver.version);
                      setCurrentSec(0);
                    }}
                    className={`px-3 py-1 rounded-full font-bold transition-all ${
                      activeVersion === ver.version
                        ? "clay-btn-sunny text-[#1C1715]"
                        : "text-[#766E6A] hover:text-[#1C1715]"
                    }`}
                  >
                    v{ver.version}
                  </button>
                ))}
              </div>
            </div>

            {/* Video Canvas (Soft Matte Charcoal Clay Monitor) */}
            <div className="relative aspect-video rounded-[24px] bg-gradient-to-br from-[#2B2421] to-[#1C1715] shadow-[inset_0_4px_10px_rgba(255,255,255,0.10),0_12px_22px_-6px_rgba(44,39,36,0.28)] overflow-hidden flex flex-col items-center justify-center text-[#FAF8F4] p-6">
              {activeDraft.previewUrl ? (
                <video
                  ref={videoRef}
                  src={activeDraft.previewUrl}
                  playsInline
                  muted
                  onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
                  onEnded={() => setIsPlaying(false)}
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="text-center space-y-2.5">
                  <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 font-jetbrains text-[11px] text-[#F7BE54]">
                    DRAFT V{activeDraft.version} · {activeDraft.fps} FPS · {activeDraft.status}
                  </span>
                  <p className="font-bricolage font-bold text-xl sm:text-2xl text-white">
                    {deal.campaignTitle} (Preview Cut)
                  </p>
                  <p className="font-jetbrains text-xs text-white/75">
                    Frame Timecode: <strong className="text-white">{formatTimecode(currentSec, activeDraft.fps)}</strong> /{" "}
                    {formatTimecode(activeDraft.durationSec, activeDraft.fps)}
                  </p>
                </div>
              )}
            </div>

            {/* Custom Timeline Bar with Pinned Feedback Markers */}
            <div className="clay-well p-4 space-y-3">
              <div className="relative h-6 flex items-center">
                <input
                  type="range"
                  aria-label="Seek video timeline"
                  min={0}
                  max={activeDraft.durationSec}
                  step={0.1}
                  value={currentSec}
                  onChange={(e) => setCurrentSec(Number(e.target.value))}
                  className="w-full accent-[#173020] cursor-pointer"
                />
                {activeDraft.comments.map((pin) => {
                  const leftPct = Math.min(96, Math.max(4, (pin.timestampSec / activeDraft.durationSec) * 100));
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      title={`@${pin.timecode}: ${pin.text}`}
                      onClick={() => setCurrentSec(pin.timestampSec)}
                      style={{ left: `${leftPct}%` }}
                      className="absolute -top-1 -translate-x-1/2 w-4 h-4 rounded-full clay-btn-coral shadow hover:scale-125 transition-transform"
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepFrame(-1)}
                    className="clay-btn clay-btn-white p-2.5"
                    title="Previous Frame"
                  >
                    <SkipBack className="w-3.5 h-3.5 text-[#1C1715]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="clay-btn clay-btn-mint font-jetbrains font-bold text-xs px-4 py-2 flex items-center gap-1.5"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? "Pause" : "Play"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(1)}
                    className="clay-btn clay-btn-white p-2.5"
                    title="Next Frame"
                  >
                    <SkipForward className="w-3.5 h-3.5 text-[#1C1715]" />
                  </button>
                </div>

                <span className="font-jetbrains text-[11px] text-[#766E6A]">
                  Click a coral timeline dot or note to seek exact frame
                </span>
              </div>
            </div>

            {/* Drag & Drop MP4 Presigned Upload */}
            <div className="clay-well p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl clay-btn-mint flex items-center justify-center shrink-0">
                  <UploadCloud className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="font-spaceGrotesk font-bold text-xs text-[#1C1715]">
                    Upload Revised Cut (.mp4 via direct R2 presigned URL)
                  </p>
                  <p className="font-jetbrains text-[10px] text-[#766E6A]">
                    {uploadProgress !== null
                      ? `Uploading ${uploadFileName} · ${uploadProgress}%`
                      : "Drag & drop or upload Draft v" + (drafts.length + 1)}
                  </p>
                </div>
              </div>

              <label className="cursor-pointer clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-4 py-2.5 shrink-0 text-center">
                <span>Upload Draft v{drafts.length + 1}</span>
                <input
                  type="file"
                  accept="video/mp4"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    void handleUploadDraft(file, file ? file.name : `draft-v${drafts.length + 1}.mp4`);
                  }}
                />
              </label>
            </div>

            {uploadProgress !== null && (
              <div className="w-full h-3.5 clay-progress-track overflow-hidden p-0.5">
                <div
                  className="h-full clay-progress-fill-mint transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>

          {/* Right 1 Col */}
          <div className="clay-card p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2D8C7] pb-2.5">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">
                Timeline Notes (v{activeDraft.version})
              </h4>
              <span className="font-jetbrains text-[10px] font-bold px-2.5 py-0.5 rounded-full clay-pill bg-[#F9ECEC] text-[#881A20]">
                {activeDraft.comments.length} pins
              </span>
            </div>

            {activeDraft.comments.length === 0 ? (
              <p className="text-xs font-jetbrains text-[#766E6A] py-4 text-center">
                No revision pins on v{activeDraft.version}. Brand review pending.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeDraft.comments.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setCurrentSec(pin.timestampSec)}
                    className="w-full text-left p-3.5 clay-well hover:scale-[1.01] transition-transform space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-jetbrains text-[10px]">
                      <span className="px-2.5 py-0.5 rounded-full clay-btn-sunny font-bold">
                        @{pin.timecode}
                      </span>
                      <span className={pin.resolved ? "text-[#173020] font-bold" : "text-[#881A20] font-bold"}>
                        {pin.resolved ? "RESOLVED ✓" : "ACTION DUE"}
                      </span>
                    </div>
                    <p className="text-xs font-sans font-semibold text-[#1C1715]">{pin.text}</p>
                    <p className="text-[10px] font-jetbrains text-[#766E6A]">
                      {pin.author} · {pin.role}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tracking Link + Live URL Submission & Watchdog Logs */}
      <div className="space-y-4">
        <CreatorSectionHeading title="Tracking Link & Live Post Watchdog" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Tracking Link Generator */}
          <div className="clay-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-2xl clay-btn-mint flex items-center justify-center">
                  <Link2 className="w-4 h-4 text-white" />
                </span>
                <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                  Attribution Tracking Link
                </h4>
              </div>
              {!trackingGenerated && (
                <button
                  type="button"
                  onClick={() => void handleGenerateTrackingLink()}
                  className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-4 py-2"
                >
                  Generate Link
                </button>
              )}
            </div>

            <div className="space-y-3 clay-well p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">Short URL</span>
                  <p className="font-jetbrains text-xs font-bold text-[#1C1715] truncate">
                    {trackingGenerated ? trackingUrl : "Click Generate Link to create short URL"}
                  </p>
                </div>
                {trackingGenerated && (
                  <button
                    type="button"
                    onClick={() => handleCopy(trackingUrl, "short")}
                    className="clay-btn clay-btn-white px-3 py-1.5 font-jetbrains text-[10px] font-bold flex items-center gap-1 shrink-0"
                  >
                    {copiedUrlType === "short" ? <Check className="w-3 h-3 text-[#173020]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrlType === "short" ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2D8C7]">
                <div className="min-w-0">
                  <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">Full UTM Destination</span>
                  <p className="font-jetbrains text-[11px] text-[#766E6A] truncate">{utmUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(utmUrl, "utm")}
                  className="clay-btn clay-btn-white px-3 py-1.5 font-jetbrains text-[10px] font-bold flex items-center gap-1 shrink-0"
                >
                  {copiedUrlType === "utm" ? <Check className="w-3 h-3 text-[#173020]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrlType === "utm" ? "Copied" : "UTM"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Post URL & Monitoring Log */}
          <div className="clay-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-2xl clay-btn-sunny flex items-center justify-center">
                <Globe className="w-4 h-4 text-[#7A4900]" />
              </span>
              <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                Live Post URL &amp; Compliance Log
              </h4>
            </div>

            <form onSubmit={(e) => void handleSubmitLiveUrl(e)} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  disabled={deal.status !== "APPROVED_TO_POST"}
                  value={livePostInput}
                  onChange={(e) => setLivePostInput(e.target.value)}
                  placeholder={
                    deal.status === "APPROVED_TO_POST"
                      ? "https://youtube.com/shorts/... or /demo-post/..."
                      : "Unlocks when draft reaches APPROVED_TO_POST"
                  }
                  className="clay-input flex-1 px-3.5 py-2.5 text-xs font-jetbrains text-[#1C1715] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={deal.status !== "APPROVED_TO_POST" || actionBusy}
                  className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-4 py-2.5 disabled:opacity-50"
                >
                  {actionBusy ? "Submitting..." : "Submit Live Post"}
                </button>
              </div>

              {IS_DEMO_MODE && /^[a-f0-9]{24}$/i.test(deal.collabId) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {deal.status === "APPROVED_TO_POST" && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleCreateDemoPostAndSubmit()}
                      className="clay-btn clay-btn-mint font-jetbrains font-bold text-[11px] px-3.5 py-1.5"
                    >
                      Demo: Auto-Create &amp; Submit Public Post →
                    </button>
                  )}
                  {deal.status === "LIVE_MONITORING" && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleVerifyDayNow()}
                      className="clay-btn clay-btn-sunny font-jetbrains font-bold text-[11px] px-3.5 py-1.5"
                    >
                      Demo: Verify Next Day Now ({deal.verifiedDaysCount}/{deal.requiredLiveDays}) →
                    </button>
                  )}
                </div>
              )}

              {livePostError && (
                <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-[#881A20] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{livePostError}</span>
                </div>
              )}
            </form>

            {/* Watchdog Audit Log */}
            <div className="space-y-2.5 pt-2 border-t border-[#E2D8C7]">
              {auditLogs.length === 0 ? (
                <p className="text-xs font-jetbrains text-[#766E6A]">
                  Daily compliance watchdog pings appear here once your live URL is submitted.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="clay-well p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-jetbrains text-[11px]">
                      <span className="font-bold text-[#173020] flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {log.dayLabel}
                      </span>
                      <span className="text-[#766E6A]">{log.timestamp}</span>
                    </div>
                    <p className="text-[11px] font-jetbrains text-[#1C1715] font-bold">
                      {log.httpStatus}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {log.checksPassed.map((chk) => (
                        <span
                          key={chk}
                          className="text-[10px] font-jetbrains px-2.5 py-0.5 rounded-full clay-pill bg-[#E8F1EC] text-[#173020]"
                        >
                          ✓ {chk}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
