"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiGet, apiPatch, apiPost, ApiError } from "@/lib/apiClient";
import { subscribeRealtime } from "@/lib/socketClient";
import {
  INITIAL_COLLABORATIONS,
  DraftVersion,
  DraftComment,
  CollaborationStatus
} from "@/lib/brandMockData";

interface DraftVersionWithMedia extends DraftVersion {
  previewUrl?: string;
}
import {
  ArrowLeft,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  CheckCircle2,
  MessageSquarePlus,
  Sparkles,
  AlertTriangle,
  Lock,
  Filter,
  Check,
  Video
} from "lucide-react";

function formatTimecode(sec: number, fps: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(
    frames
  ).padStart(2, "0")}`;
}

interface BrandVideoReviewProps {
  collabId?: string;
}

export default function BrandVideoReviewStudioPage({
  collabId: propCollabId
}: BrandVideoReviewProps = {}) {
  const params = useParams();
  const slugParam = Array.isArray(params?.slug) ? params.slug[1] : undefined;
  const collabId = String(propCollabId || params?.collabId || slugParam || "collab-2");

  const initialCollab =
    INITIAL_COLLABORATIONS.find((c) => c.id === collabId) ||
    INITIAL_COLLABORATIONS.find((c) => c.drafts.length > 0) ||
    INITIAL_COLLABORATIONS[0];

  const [meta, setMeta] = useState({
    campaignId: initialCollab.campaignId,
    campaignTitle: initialCollab.campaignTitle,
    creatorName: initialCollab.creatorName,
    creatorHandle: initialCollab.creatorHandle
  });
  const [collabStatus, setCollabStatus] = useState<CollaborationStatus>(initialCollab.status);
  const [drafts, setDrafts] = useState<DraftVersionWithMedia[]>(
    initialCollab.drafts.length > 0
      ? initialCollab.drafts
      : [
          {
            version: 1,
            processingStatus: "READY",
            durationSec: 36,
            fps: 30,
            uploadedAt: "2026-11-26T10:00:00Z",
            decision: "PENDING",
            comments: []
          }
        ]
  );

  const latestVersionNum = Math.max(...drafts.map((d) => d.version));
  const [selectedVersion, setSelectedVersion] = useState<number>(latestVersionNum);

  const activeDraft =
    drafts.find((d) => d.version === selectedVersion) || drafts[drafts.length - 1];
  const isLatestVersion = activeDraft.version === latestVersionNum;
  const duration = activeDraft.durationSec || 36;
  const fps = activeDraft.fps || 30;

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hoveredComment, setHoveredComment] = useState<DraftComment | null>(null);
  const [unresolvedOnly, setUnresolvedOnly] = useState<boolean>(false);

  const [composerText, setComposerText] = useState<string>("");
  const [pinnedTimestamp, setPinnedTimestamp] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const timelineRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3400);
  };

  const loadCollaboration = useCallback(async () => {
    if (!/^[a-f0-9]{24}$/i.test(collabId)) return;
    try {
      const col = await apiGet<{
        campaignId: string;
        status: CollaborationStatus;
        campaign?: { id: string; title: string };
        creator?: { displayName?: string; primaryHandle?: string };
        drafts?: Array<{
          version: number;
          processingStatus: DraftVersion["processingStatus"];
          durationSec?: number;
          fps?: number;
          uploadedAt: string;
          decision: DraftVersion["decision"];
          previewUrl?: string;
          comments?: Array<{
            _id?: string;
            id?: string;
            timestampSec: number;
            authorName: string;
            authorRole: string;
            text: string;
            resolved: boolean;
            createdAt: string;
          }>;
        }>;
      }>(`/api/v1/collaborations/${encodeURIComponent(collabId)}`);

      setMeta({
        campaignId: col.campaign?.id || col.campaignId,
        campaignTitle: col.campaign?.title || "Campaign Review",
        creatorName: col.creator?.displayName || "Creator",
        creatorHandle: col.creator?.primaryHandle || "@creator"
      });
      setCollabStatus(col.status);

      if (Array.isArray(col.drafts) && col.drafts.length > 0) {
        const mapped: DraftVersionWithMedia[] = col.drafts.map((d) => ({
          version: d.version,
          processingStatus: d.processingStatus,
          durationSec: d.durationSec ?? 36,
          fps: d.fps ?? 30,
          uploadedAt: d.uploadedAt,
          decision: d.decision,
          previewUrl: d.previewUrl,
          comments: (d.comments ?? []).map((cm) => ({
            id: cm._id || cm.id || `cm-${Math.random()}`,
            timestampSec: cm.timestampSec,
            authorName: cm.authorName,
            authorRole: cm.authorRole,
            text: cm.text,
            resolved: cm.resolved,
            createdAt: cm.createdAt
          }))
        }));
        setDrafts(mapped);
        setSelectedVersion(mapped[mapped.length - 1]!.version);
      }
    } catch {
      // Unauthenticated fallback uses sample review data
    }
  }, [collabId]);

  useEffect(() => {
    void loadCollaboration();
    const unsub = subscribeRealtime((eventName, payload) => {
      if (
        (eventName === "draft.processed" || eventName === "collaboration.updated") &&
        (!payload.collaborationId || payload.collaborationId === collabId)
      ) {
        void loadCollaboration();
      }
    });
    return unsub;
  }, [collabId, loadCollaboration]);

  useEffect(() => {
    if (!/^[a-f0-9]{24}$/i.test(collabId) || !selectedVersion) return;
    void apiGet<{
      draft: {
        version: number;
        processingStatus: DraftVersion["processingStatus"];
        durationSec?: number;
        fps?: number;
        decision: DraftVersion["decision"];
        previewUrl?: string;
        comments: DraftComment[];
      };
    }>(`/api/v1/collaborations/${encodeURIComponent(collabId)}/drafts/${selectedVersion}`)
      .then((res) => {
        setDrafts((prev) =>
          prev.map((d) =>
            d.version === res.draft.version
              ? {
                  ...d,
                  processingStatus: res.draft.processingStatus,
                  durationSec: res.draft.durationSec ?? d.durationSec,
                  fps: res.draft.fps ?? d.fps,
                  decision: res.draft.decision,
                  previewUrl: res.draft.previewUrl ?? d.previewUrl,
                  comments: res.draft.comments
                }
              : d
          )
        );
      })
      .catch(() => undefined);
  }, [collabId, selectedVersion]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      void vid.play().catch(() => undefined);
    } else {
      vid.pause();
      if (Math.abs(vid.currentTime - currentTime) > 0.04) {
        vid.currentTime = currentTime;
      }
    }
  }, [isPlaying, currentTime]);

  // Playback loop at ~30fps
  useEffect(() => {
    if (!isPlaying) return undefined;
    const stepMs = 1000 / fps;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 1 / fps;
        if (next >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
    }, stepMs);
    return () => clearInterval(interval);
  }, [isPlaying, fps, duration]);

  const stepFrame = useCallback(
    (deltaFrames: number) => {
      setIsPlaying(false);
      setCurrentTime((prev) => {
        const next = Math.min(duration, Math.max(0, prev + deltaFrames / fps));
        setPinnedTimestamp(next);
        return next;
      });
    },
    [duration, fps]
  );

  // Keyboard shortcuts: Space (Play/Pause), ArrowLeft/ArrowRight (Frame step)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepFrame(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepFrame]);

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const sec = Number((ratio * duration).toFixed(2));
    setIsPlaying(false);
    setCurrentTime(sec);
    setPinnedTimestamp(sec);
    if (isLatestVersion) {
      inputRef.current?.focus();
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLatestVersion) return;
    const trimmed = composerText.trim();
    if (!trimmed) return;

    if (/^[a-f0-9]{24}$/i.test(collabId)) {
      try {
        const res = await apiPost<{ comment: DraftComment }>(
          `/api/v1/collaborations/${encodeURIComponent(collabId)}/drafts/${activeDraft.version}/comments`,
          { timestampSec: Number(pinnedTimestamp.toFixed(2)), text: trimmed }
        );
        setDrafts((prev) =>
          prev.map((d) =>
            d.version === activeDraft.version
              ? {
                  ...d,
                  comments: [...d.comments, res.comment].sort(
                    (a, b) => a.timestampSec - b.timestampSec
                  )
                }
              : d
          )
        );
        setComposerText("");
        showToast(`Pinned feedback marker @ ${formatTimecode(pinnedTimestamp, fps)}`);
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Failed to pin comment.");
        return;
      }
    }

    const newComment: DraftComment = {
      id: `c-${Date.now()}`,
      timestampSec: pinnedTimestamp,
      authorName: "Arun Mehta",
      authorRole: "OWNER",
      text: trimmed,
      resolved: false,
      createdAt: new Date().toISOString()
    };

    setDrafts((prev) =>
      prev.map((d) =>
        d.version === activeDraft.version
          ? {
              ...d,
              comments: [...d.comments, newComment].sort(
                (a, b) => a.timestampSec - b.timestampSec
              )
            }
          : d
      )
    );
    setComposerText("");
    showToast(`Pinned feedback marker @ ${formatTimecode(pinnedTimestamp, fps)}`);
  };

  const toggleResolved = async (commentId: string) => {
    const existing = activeDraft.comments.find((c) => c.id === commentId);
    const nextResolved = existing ? !existing.resolved : true;

    if (/^[a-f0-9]{24}$/i.test(collabId) && /^[a-f0-9]{24}$/i.test(commentId)) {
      try {
        await apiPatch(
          `/api/v1/collaborations/${encodeURIComponent(collabId)}/drafts/${activeDraft.version}/comments/${encodeURIComponent(commentId)}`,
          { resolved: nextResolved }
        );
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Failed to update comment.");
        return;
      }
    }

    setDrafts((prev) =>
      prev.map((d) =>
        d.version === activeDraft.version
          ? {
              ...d,
              comments: d.comments.map((c) =>
                c.id === commentId ? { ...c, resolved: nextResolved } : c
              )
            }
          : d
      )
    );
  };

  const handleRequestChanges = async () => {
    if (!isLatestVersion) return;
    if (activeDraft.comments.length === 0) {
      showToast("Add at least one timestamped comment before requesting changes.");
      return;
    }

    if (/^[a-f0-9]{24}$/i.test(collabId)) {
      try {
        await apiPost(
          `/api/v1/collaborations/${encodeURIComponent(collabId)}/drafts/${activeDraft.version}/request-changes`
        );
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Could not request changes.");
        return;
      }
    }

    setDrafts((prev) =>
      prev.map((d) =>
        d.version === activeDraft.version ? { ...d, decision: "CHANGES_REQUESTED" } : d
      )
    );
    setCollabStatus("CHANGES_REQUESTED");
    showToast("Changes requested. Creator notified with pinned timeline markers.");
  };

  const handleApproveToPost = async () => {
    if (!isLatestVersion) return;
    if (/^[a-f0-9]{24}$/i.test(collabId)) {
      try {
        await apiPost(
          `/api/v1/collaborations/${encodeURIComponent(collabId)}/drafts/${activeDraft.version}/approve`
        );
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Could not approve draft.");
        return;
      }
    }

    setDrafts((prev) =>
      prev.map((d) =>
        d.version === activeDraft.version ? { ...d, decision: "APPROVED" } : d
      )
    );
    setCollabStatus("APPROVED_TO_POST");
    showToast("Draft Approved! Creator unlocked to submit Live Post URL.");
  };

  const visibleComments = activeDraft.comments.filter((c) =>
    unresolvedOnly ? !c.resolved : true
  );
  const currentFrame = Math.floor(currentTime * fps);
  const progressPct = Math.min(100, Math.max(0, (currentTime / duration) * 100));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navigation & Review Header */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href={`/brand/campaigns/${meta.campaignId}`}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#5E1015] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {meta.campaignTitle}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-instrument text-3xl sm:text-4xl text-[#1C1715]">
              {meta.creatorName}{" "}
              <span className="text-[#766E6A] text-2xl">({meta.creatorHandle})</span>
            </h2>
            <span className="text-[11px] font-mono font-bold bg-[#FFF4DD] text-[#B8780E] border border-[#EAA023] px-2.5 py-0.5 rounded-full">
              [{collabStatus}]
            </span>
          </div>
          <p className="text-xs font-mono text-[#766E6A]">
            Shortcuts: [SPACE] Play/Pause · [← / →] Step ±1 Frame ({fps} fps) · Click timeline to pin marker
          </p>
        </div>

        {/* Version Switcher & Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl font-mono text-xs">
            {drafts.map((d) => (
              <button
                key={d.version}
                onClick={() => {
                  setSelectedVersion(d.version);
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                  selectedVersion === d.version
                    ? "bg-[#5E1015] text-[#FAF6EE]"
                    : "text-[#766E6A] hover:text-[#1C1715]"
                }`}
              >
                <span>v{d.version}</span>
                {d.version < latestVersionNum && <Lock className="w-3 h-3 opacity-70" />}
              </button>
            ))}
          </div>

          <button
            onClick={handleRequestChanges}
            disabled={!isLatestVersion}
            className="retro-btn px-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-[#5E1015] font-mono font-bold text-xs hover:bg-[#F8ECEE] disabled:opacity-40 flex items-center gap-1.5 shadow-retro-sm"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Request Changes</span>
          </button>

          <button
            onClick={handleApproveToPost}
            disabled={!isLatestVersion}
            className="retro-btn px-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#0F2217] disabled:opacity-40 flex items-center gap-1.5 shadow-retro"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>Approve to Post</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Review Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Video Player & Frame-Accurate Scrubber (7 cols) */}
        <div className="lg:col-span-7 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro-lg space-y-4">
          {/* 720p Preview Canvas */}
          <div className="relative aspect-video w-full rounded-xl border-2 border-[#1C1715] bg-[#1C1715] overflow-hidden flex flex-col items-center justify-center text-[#FAF6EE] select-none">
            {activeDraft.previewUrl && activeDraft.processingStatus === "READY" ? (
              <video
                ref={videoRef}
                src={activeDraft.previewUrl}
                playsInline
                muted
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onEnded={() => setIsPlaying(false)}
                className="absolute inset-0 w-full h-full object-contain bg-black"
              />
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-br from-[#173020] via-[#1C1715] to-[#5E1015] opacity-90" />
                <div className="relative z-10 text-center space-y-3 px-6">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF6EE]/10 border border-[#FAF6EE]/25 text-[11px] font-mono">
                    <Video className="w-3.5 h-3.5 text-[#EAA023]" />
                    <span>720p H.264 PREVIEW · DRAFT v{activeDraft.version}</span>
                  </div>
                  <p className="font-instrument italic text-4xl sm:text-5xl text-[#FAF6EE]">
                    {meta.campaignTitle}
                  </p>
                  <p className="font-mono text-xs text-[#FAF6EE]/75">
                    {formatTimecode(currentTime, fps)} · Frame #{currentFrame} ({fps} fps)
                  </p>
                </div>
              </>
            )}

            {/* Center Play Overlay Button */}
            <button
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="absolute bottom-4 left-4 z-20 w-10 h-10 rounded-full bg-[#FAF6EE] text-[#1C1715] border-2 border-[#1C1715] flex items-center justify-center shadow-retro-sm hover:bg-[#EAA023] transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <div className="absolute bottom-4 right-4 z-20 bg-[#1C1715]/85 border border-[#FAF6EE]/25 px-3 py-1 rounded-lg font-mono text-[11px] text-[#FAF6EE]">
              {formatTimecode(currentTime, fps)} / {formatTimecode(duration, fps)}
            </div>
          </div>

          {/* Custom Timeline Scrubber with Comment Markers */}
          <div className="space-y-2 pt-2">
            <div className="relative">
              {hoveredComment && (
                <div
                  className="absolute -top-11 -translate-x-1/2 z-30 bg-[#1C1715] text-[#FAF6EE] px-2.5 py-1 rounded-lg font-mono text-[10px] whitespace-nowrap shadow-retro-sm pointer-events-none"
                  style={{
                    left: `${Math.min(92, Math.max(8, (hoveredComment.timestampSec / duration) * 100))}%`
                  }}
                >
                  @{formatTimecode(hoveredComment.timestampSec, fps)}: {hoveredComment.text.slice(0, 42)}
                  {hoveredComment.text.length > 42 ? "…" : ""}
                </div>
              )}

              <div
                ref={timelineRef}
                onClick={handleTimelineClick}
                className="relative h-6 rounded-lg border-2 border-[#1C1715] bg-[#FAF6EE] cursor-pointer overflow-visible flex items-center"
              >
                {/* Buffered Range */}
                <div className="absolute left-0 top-0 bottom-0 w-[92%] bg-[#E8F1EC] rounded-l-md pointer-events-none" />
                {/* Progress Fill */}
                <div
                  className="absolute left-0 top-0 bottom-0 bg-[#5E1015] rounded-l-md pointer-events-none"
                  style={{ width: `${progressPct}%` }}
                />

                {/* Pinned Comment Markers */}
                {activeDraft.comments.map((c) => {
                  const leftPct = Math.min(98, Math.max(2, (c.timestampSec / duration) * 100));
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsPlaying(false);
                        setCurrentTime(c.timestampSec);
                        setPinnedTimestamp(c.timestampSec);
                      }}
                      onMouseEnter={() => setHoveredComment(c)}
                      onMouseLeave={() => setHoveredComment(null)}
                      style={{ left: `${leftPct}%` }}
                      className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#1C1715] z-20 transition-transform hover:scale-125 ${
                        c.resolved ? "bg-emerald-500" : "bg-[#EAA023]"
                      }`}
                      aria-label={`Jump to comment at ${formatTimecode(c.timestampSec, fps)}`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Frame Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => stepFrame(-1)}
                  className="px-3 py-1.5 rounded-lg border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold hover:bg-[#FFFDF9] flex items-center gap-1"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span>-1 Frame</span>
                </button>
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className="px-4 py-1.5 rounded-lg border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono text-xs font-bold hover:bg-[#490C10] flex items-center gap-1.5"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? "Pause" : "Play"}</span>
                </button>
                <button
                  onClick={() => stepFrame(1)}
                  className="px-3 py-1.5 rounded-lg border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold hover:bg-[#FFFDF9] flex items-center gap-1"
                >
                  <span>+1 Frame</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="font-mono text-xs bg-[#FAF6EE] border border-[#1C1715]/25 px-3 py-1.5 rounded-lg">
                Frame: <strong className="text-[#5E1015]">#{currentFrame}</strong> ·{" "}
                <strong>{formatTimecode(currentTime, fps)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Timestamped Comments Composer & List (5 cols) */}
        <div className="lg:col-span-5 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 shadow-retro-lg space-y-4">
          <div className="flex items-center justify-between border-b-2 border-[#1C1715] pb-3">
            <div>
              <h3 className="font-instrument text-2xl text-[#1C1715]">
                Pinned Notes (v{activeDraft.version})
              </h3>
              <p className="text-[11px] font-mono text-[#766E6A]">
                {isLatestVersion
                  ? "Latest version · Click timeline to pin timestamped feedback"
                  : "Read-only historical version"}
              </p>
            </div>

            <button
              onClick={() => setUnresolvedOnly((u) => !u)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold flex items-center gap-1 ${
                unresolvedOnly
                  ? "bg-[#5E1015] text-[#FAF6EE] border-[#1C1715]"
                  : "bg-[#FAF6EE] text-[#453E3B] border-[#1C1715]/25"
              }`}
            >
              <Filter className="w-3 h-3" />
              <span>Unresolved</span>
            </button>
          </div>

          {/* Comment Composer (only active on latest version) */}
          {isLatestVersion ? (
            <form onSubmit={handleAddComment} className="space-y-2.5 bg-[#FAF6EE] p-3.5 rounded-xl border-2 border-[#1C1715]">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="font-bold text-[#5E1015]">
                  Pinning at @{formatTimecode(pinnedTimestamp, fps)}
                </span>
                <button
                  type="button"
                  onClick={() => setPinnedTimestamp(currentTime)}
                  className="text-[#173020] font-bold hover:underline"
                >
                  Use Current Frame
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder="Write frame-specific revision note..."
                  className="flex-1 px-3 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] text-xs font-sans text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#490C10] flex items-center gap-1 shrink-0"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Pin</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20 text-xs font-mono text-[#766E6A] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              <span>Historical version v{activeDraft.version} is read-only. Switch to v{latestVersionNum} to decide.</span>
            </div>
          )}

          {/* Comments List */}
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {visibleComments.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-[#1C1715]/30 text-xs font-mono text-[#766E6A]">
                No comments in this view. Click anywhere on the video timeline to pin one.
              </div>
            ) : (
              visibleComments.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTime(c.timestampSec);
                    setPinnedTimestamp(c.timestampSec);
                  }}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all space-y-2 ${
                    c.resolved
                      ? "bg-[#E8F1EC]/60 border-[#173020]/30"
                      : "bg-[#FFFDF9] border-[#1C1715] shadow-retro-sm hover:border-[#EAA023]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#5E1015] text-[#FAF6EE] font-mono text-[11px] font-bold">
                      @{formatTimecode(c.timestampSec, fps)}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleResolved(c.id);
                      }}
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold flex items-center gap-1 ${
                        c.resolved
                          ? "bg-[#173020] text-[#FAF6EE] border-[#173020]"
                          : "bg-[#FAF6EE] text-[#453E3B] border-[#1C1715]/30 hover:border-[#1C1715]"
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{c.resolved ? "Resolved" : "Mark Resolved"}</span>
                    </button>
                  </div>

                  <p className="text-xs font-sans text-[#1C1715] leading-relaxed">{c.text}</p>
                  <p className="text-[10px] font-mono text-[#766E6A]">
                    {c.authorName} [{c.authorRole}]
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
