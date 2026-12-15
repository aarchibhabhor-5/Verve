"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import CreatorSectionHeading from "@/components/Creator/CreatorSectionHeading";
import {
  INITIAL_CREATOR_DEALS,
  INITIAL_STUDIO_DRAFTS,
  INITIAL_AUDIT_LOGS,
  StudioDraftVersion,
  formatINR
} from "@/lib/creatorMockData";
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
  const rawSlug = params?.slug;
  const collabId = Array.isArray(rawSlug) ? rawSlug[1] : undefined;

  const baseDeal =
    INITIAL_CREATOR_DEALS.find((d) => d.collabId === collabId) || INITIAL_CREATOR_DEALS[0];

  const [deal, setDeal] = useState(baseDeal);
  const [drafts, setDrafts] = useState<StudioDraftVersion[]>(
    INITIAL_STUDIO_DRAFTS[deal.collabId] || [
      {
        version: 1,
        uploadedAt: "2 days ago",
        durationSec: 40,
        fps: 30,
        status: deal.status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "APPROVED",
        comments: []
      }
    ]
  );
  const [activeVersion, setActiveVersion] = useState<number>(drafts[drafts.length - 1]?.version || 1);

  const activeDraft = drafts.find((v) => v.version === activeVersion) || drafts[0];
  const [currentSec, setCurrentSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);

  const [trackingUrl] = useState(
    deal.trackingShortUrl || `https://vrv.io/go/aarchi-${deal.collabId}`
  );
  const [trackingGenerated, setTrackingGenerated] = useState(Boolean(deal.trackingShortUrl));
  const [copiedUrlType, setCopiedUrlType] = useState<"short" | "utm" | null>(null);

  const [livePostInput, setLivePostInput] = useState(deal.livePostUrl || "");
  const [livePostError, setLivePostError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS[deal.collabId] || []);

  const utmUrl = `https://brand.verve.in/p/${deal.campaignId}?utm_source=verve&utm_medium=creator&utm_campaign=${deal.collabId}`;
  const currentStepIdx = getActiveStepIndex(deal.status);

  const handleUploadDraft = (fileName: string) => {
    setUploadFileName(fileName);
    setUploadProgress(15);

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

  const handleCopy = (val: string, kind: "short" | "utm") => {
    navigator.clipboard?.writeText(val);
    setCopiedUrlType(kind);
    setTimeout(() => setCopiedUrlType(null), 1600);
  };

  const handleSubmitLiveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = livePostInput.trim();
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
          className="inline-flex items-center gap-2 text-xs font-jetbrains font-bold text-[#1C1715] hover:text-[#881A20]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Command Center</span>
        </Link>

        <div className="flex items-center gap-2 font-jetbrains text-[11px]">
          <span className="px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#1C1715]/30 text-[#453E3B]">
            {deal.brandName} · {deal.collabId}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#173020] text-[#FAF6EE] font-bold">
            {formatINR(deal.basePayoutPaise + deal.earnedBonusPaise)} Escrow
          </span>
        </div>
      </div>

      {/* Milestone Stepper Panel */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="font-jetbrains text-[11px] font-bold text-[#881A20]">
              [SUBMISSION &amp; TRACKING_STUDIO] · {deal.deliverableSummary}
            </span>
            <h2 className="font-bricolage font-extrabold text-2xl sm:text-3xl text-[#1C1715] tracking-tight">
              {deal.campaignTitle}
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFF4DD] border-2 border-[#1C1715] font-jetbrains text-xs font-bold text-[#1C1715]">
            <Clock className="w-4 h-4 text-[#B8780E]" />
            <span>
              Day {deal.verifiedDaysCount}/{deal.requiredLiveDays} · {deal.nextAuditIn}
            </span>
          </div>
        </div>

        {/* 5-Stage Milestone Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
          {MILESTONES.map((step, idx) => {
            const done = idx < currentStepIdx;
            const current = idx === currentStepIdx;
            return (
              <div
                key={step}
                className={`p-3 rounded-xl border-2 text-xs font-jetbrains transition-colors ${
                  done
                    ? "bg-[#E8F1EC] border-[#173020] text-[#173020]"
                    : current
                    ? "bg-[#1C1715] border-[#1C1715] text-[#FAF6EE]"
                    : "bg-[#FAF6EE] border-[#1C1715]/20 text-[#766E6A]"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-[10px]">STEP 0{idx + 1}</span>
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#173020]" />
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
          <div className="lg:col-span-2 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[#881A20]" />
                <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">
                  Draft Preview · Version v{activeDraft.version}
                </h4>
              </div>

              <div className="flex items-center gap-1.5 bg-[#FAF6EE] p-1 rounded-xl border border-[#1C1715]/25 font-jetbrains text-[11px]">
                {drafts.map((ver) => (
                  <button
                    key={ver.version}
                    type="button"
                    onClick={() => {
                      setActiveVersion(ver.version);
                      setCurrentSec(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                      activeVersion === ver.version
                        ? "bg-[#EAA023] text-[#1C1715] border border-[#1C1715]"
                        : "text-[#766E6A] hover:text-[#1C1715]"
                    }`}
                  >
                    v{ver.version}
                  </button>
                ))}
              </div>
            </div>

            {/* Video Canvas */}
            <div className="relative aspect-video bg-[#1C1715] rounded-xl border-2 border-[#1C1715] overflow-hidden flex flex-col items-center justify-center text-[#FAF6EE] p-6">
              <div className="text-center space-y-2">
                <span className="px-3 py-1 rounded-full bg-[#2B2523] border border-[#EAA023]/40 font-jetbrains text-[11px] text-[#EAA023]">
                  [DRAFT_V{activeDraft.version} · {activeDraft.fps} FPS · {activeDraft.status}]
                </span>
                <p className="font-bricolage font-bold text-xl sm:text-2xl text-[#FAF6EE]">
                  {deal.campaignTitle} (Preview Cut)
                </p>
                <p className="font-jetbrains text-xs text-[#FAF6EE]/75">
                  Frame Timecode: <strong className="text-[#FAF6EE]">{formatTimecode(currentSec, activeDraft.fps)}</strong> /{" "}
                  {formatTimecode(activeDraft.durationSec, activeDraft.fps)}
                </p>
              </div>
            </div>

            {/* Custom Timeline Bar with Pinned Feedback Markers */}
            <div className="bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/20 space-y-3">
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
                      className="absolute -top-1 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#881A20] border-2 border-[#FAF6EE] shadow hover:scale-125 transition-transform"
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepFrame(-1)}
                    className="p-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/30 hover:border-[#1C1715]"
                    title="Previous Frame"
                  >
                    <SkipBack className="w-3.5 h-3.5 text-[#1C1715]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#173020] text-[#FAF6EE] font-jetbrains font-bold text-xs border border-[#1C1715] flex items-center gap-1.5"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? "Pause" : "Play"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(1)}
                    className="p-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/30 hover:border-[#1C1715]"
                    title="Next Frame"
                  >
                    <SkipForward className="w-3.5 h-3.5 text-[#1C1715]" />
                  </button>
                </div>

                <span className="font-jetbrains text-[11px] text-[#766E6A]">
                  Click a crimson timeline dot or note to seek exact frame
                </span>
              </div>
            </div>

            {/* Drag & Drop MP4 Presigned Upload */}
            <div className="border-2 border-dashed border-[#173020] bg-[#E8F1EC]/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#173020] text-[#FAF6EE] flex items-center justify-center shrink-0">
                  <UploadCloud className="w-4 h-4" />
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

              <label className="cursor-pointer retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#0F2217] shrink-0 text-center">
                <span>Upload Draft v{drafts.length + 1}</span>
                <input
                  type="file"
                  accept="video/mp4"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    handleUploadDraft(file ? file.name : `draft-v${drafts.length + 1}.mp4`);
                  }}
                />
              </label>
            </div>

            {uploadProgress !== null && (
              <div className="w-full h-2.5 bg-[#FAF6EE] border border-[#1C1715] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#173020] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>

          {/* Right 1 Col */}
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro space-y-3">
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-2.5">
              <h4 className="font-bricolage font-bold text-lg text-[#1C1715]">
                Timeline Notes (v{activeDraft.version})
              </h4>
              <span className="font-jetbrains text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F9ECEC] text-[#881A20] border border-[#881A20]/30">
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
                    className="w-full text-left p-3 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20 hover:border-[#881A20] transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-jetbrains text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-[#1C1715] text-[#EAA023] font-bold">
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
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#173020]" />
                <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                  Attribution Tracking Link
                </h4>
              </div>
              {!trackingGenerated && (
                <button
                  type="button"
                  onClick={() => setTrackingGenerated(true)}
                  className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-3.5 py-1.5 rounded-xl border-2 border-[#1C1715]"
                >
                  Generate Link
                </button>
              )}
            </div>

            <div className="space-y-3 bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/20">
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
                    className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/30 font-jetbrains text-[10px] font-bold flex items-center gap-1 shrink-0"
                  >
                    {copiedUrlType === "short" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrlType === "short" ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1C1715]/15">
                <div className="min-w-0">
                  <span className="text-[10px] font-jetbrains uppercase text-[#766E6A]">Full UTM Destination</span>
                  <p className="font-jetbrains text-[11px] text-[#766E6A] truncate">{utmUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(utmUrl, "utm")}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/30 font-jetbrains text-[10px] font-bold flex items-center gap-1 shrink-0"
                >
                    {copiedUrlType === "utm" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrlType === "utm" ? "Copied" : "UTM"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Post URL & Monitoring Log */}
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#EAA023]" />
              <h4 className="font-bricolage font-bold text-xl text-[#1C1715]">
                Live Post URL &amp; Compliance Log
              </h4>
            </div>

            <form onSubmit={handleSubmitLiveUrl} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  disabled={deal.status !== "APPROVED_TO_POST"}
                  value={livePostInput}
                  onChange={(e) => setLivePostInput(e.target.value)}
                  placeholder={
                    deal.status === "APPROVED_TO_POST"
                      ? "https://youtube.com/shorts/..."
                      : "Unlocks when draft reaches APPROVED_TO_POST"
                  }
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715] text-xs font-jetbrains text-[#1C1715] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={deal.status !== "APPROVED_TO_POST"}
                  className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] disabled:opacity-50"
                >
                  Submit Live Post
                </button>
              </div>

              {livePostError && (
                <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-[#881A20] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{livePostError}</span>
                </div>
              )}
            </form>

            {/* Watchdog Audit Log */}
            <div className="space-y-2 pt-2 border-t border-[#1C1715]/15">
              {auditLogs.length === 0 ? (
                <p className="text-xs font-jetbrains text-[#766E6A]">
                  Daily compliance watchdog pings appear here once your live URL is submitted.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/20 space-y-1"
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
                          className="text-[10px] font-jetbrains px-2 py-0.5 rounded bg-[#E8F1EC] text-[#173020] border border-[#173020]/30"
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
