import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import ffmpeg from "fluent-ffmpeg";
import ffmpegStatic from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import { Types } from "mongoose";
import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";
import { publishRealtimeEvent } from "../integrations/realtime";
import type { R2Service } from "../integrations/r2";
import {
  CampaignModel,
  CollaborationModel,
  OrganizationModel
} from "../models";
import { transitionCollaboration } from "../modules/collaborations/collaboration.service";
import { MEDIA_QUEUE_NAME, type MediaJobData } from "../queues/media.queue";

let binariesConfigured = false;

/** Configures fluent-ffmpeg to use static binaries bundled cleanly across Windows/Linux/macOS. */
export function ensureFfmpegBinaries(): void {
  if (binariesConfigured) return;
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
    ffmpeg.setFfmpegPath(ffmpegStatic);
  }
  if (ffprobeStatic?.path && fs.existsSync(ffprobeStatic.path)) {
    ffmpeg.setFfprobePath(ffprobeStatic.path);
  }
  binariesConfigured = true;
}

export interface VideoProbeInfo {
  durationSec: number;
  fps: number;
  hasAudio: boolean;
}

function parseFrameRate(raw?: string): number {
  if (!raw || raw === "0/0") return 30;
  const parts = raw.split("/");
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return Math.round((num / den) * 100) / 100;
    }
  }
  const direct = Number(raw);
  return Number.isFinite(direct) && direct > 0 ? Math.round(direct * 100) / 100 : 30;
}

export async function probeVideoFile(filePath: string): Promise<VideoProbeInfo> {
  ensureFfmpegBinaries();
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        reject(err);
        return;
      }
      const videoStream = metadata.streams.find((s) => s.codec_type === "video");
      if (!videoStream) {
        reject(new Error("Uploaded file does not contain a video stream"));
        return;
      }
      const hasAudio = metadata.streams.some((s) => s.codec_type === "audio");
      const rawDuration = Number(metadata.format.duration ?? videoStream.duration ?? 0);
      const durationSec = Number.isFinite(rawDuration) && rawDuration > 0
        ? Math.round(rawDuration * 100) / 100
        : 0;
      const fps = Math.max(
        1,
        parseFrameRate(videoStream.avg_frame_rate ?? videoStream.r_frame_rate)
      );
      resolve({ durationSec, fps, hasAudio });
    });
  });
}

export async function transcodePreviewAndThumb(params: {
  inputPath: string;
  previewOutPath: string;
  thumbOutPath: string;
  probe: VideoProbeInfo;
}): Promise<void> {
  ensureFfmpegBinaries();

  await new Promise<void>((resolve, reject) => {
    const command = ffmpeg(params.inputPath)
      .videoCodec("libx264")
      .outputOptions([
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "veryfast",
        "-movflags",
        "+faststart",
        "-vf",
        "scale=min(1280\\,iw):min(720\\,ih):force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2"
      ]);

    if (params.probe.hasAudio) {
      command.audioCodec("aac");
    } else {
      command.noAudio();
    }

    command
      .format("mp4")
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .save(params.previewOutPath);
  });

  // Capture JPEG thumbnail at 1.0s (or midpoint for very short <1.2s test fixtures)
  const seekSec =
    params.probe.durationSec >= 1.2
      ? 1
      : Math.max(0, Math.round((params.probe.durationSec * 0.5) * 100) / 100);

  await new Promise<void>((resolve, reject) => {
    ffmpeg(params.inputPath)
      .seekInput(seekSec)
      .frames(1)
      .outputOptions(["-q:v", "4"])
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .save(params.thumbOutPath);
  });
}

export interface ProcessMediaJobDeps {
  r2: R2Service;
  env: AppEnv;
  isFinalAttempt?: boolean;
}

/**
 * Pipeline 4 processor: downloads raw draft MP4, probes duration/fps, produces
 * 720p H.264 `+faststart` preview + 1s JPEG thumbnail, uploads processed keys,
 * cleans up the raw R2 file, moves collaboration to DRAFT_SUBMITTED, and emits `draft.processed`.
 */
export async function processMediaJob(
  data: MediaJobData,
  deps: ProcessMediaJobDeps
): Promise<{
  skipped?: boolean;
  previewKey?: string;
  thumbKey?: string;
  durationSec?: number;
  fps?: number;
}> {
  const collabId = new Types.ObjectId(data.collaborationId);
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    logger.warn({ data }, "Collaboration missing for media job; skipping");
    return { skipped: true };
  }

  const draft = collab.drafts.find((d) => d.version === data.version);
  if (!draft) {
    logger.warn({ data }, "Draft version missing for media job; skipping");
    return { skipped: true };
  }

  // Idempotent guard if job is re-delivered after successful transcode
  if (draft.processingStatus === "READY" && draft.previewUrl && draft.thumbUrl) {
    return {
      skipped: true,
      previewKey: draft.previewUrl,
      thumbKey: draft.thumbUrl,
      durationSec: draft.durationSec,
      fps: draft.fps
    };
  }

  const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "verve-media-"));
  const rawLocalPath = path.join(workDir, `raw-v${data.version}.mp4`);
  const previewLocalPath = path.join(workDir, `preview-v${data.version}.mp4`);
  const thumbLocalPath = path.join(workDir, `thumb-v${data.version}.jpg`);

  const suffix = crypto.randomBytes(3).toString("hex");
  const previewKey = `processed/${data.collaborationId}/v${data.version}-${suffix}-preview.mp4`;
  const thumbKey = `processed/${data.collaborationId}/v${data.version}-${suffix}-thumb.jpg`;

  try {
    await deps.r2.downloadToFile(data.rawKey, rawLocalPath);
    const probe = await probeVideoFile(rawLocalPath);

    await transcodePreviewAndThumb({
      inputPath: rawLocalPath,
      previewOutPath: previewLocalPath,
      thumbOutPath: thumbLocalPath,
      probe
    });

    await Promise.all([
      deps.r2.uploadFile(previewKey, previewLocalPath, "video/mp4"),
      deps.r2.uploadFile(thumbKey, thumbLocalPath, "image/jpeg")
    ]);

    const processedFields = {
      "drafts.$.processingStatus": "READY",
      "drafts.$.previewUrl": previewKey,
      "drafts.$.thumbUrl": thumbKey,
      "drafts.$.durationSec": probe.durationSec,
      "drafts.$.fps": probe.fps
    };

    const latestCollab = await CollaborationModel.findById(collabId);
    if (!latestCollab) {
      return { skipped: true };
    }

    const canSubmitTransition =
      latestCollab.status === "ACCEPTED" || latestCollab.status === "CHANGES_REQUESTED";

    if (canSubmitTransition) {
      const [campaign, org] = await Promise.all([
        CampaignModel.findById(latestCollab.campaignId).select("title"),
        OrganizationModel.findById(latestCollab.orgId).select("members")
      ]);
      const brandRecipients = (org?.members ?? [])
        .filter((m) => m.role === "OWNER" || m.role === "CAMPAIGN_MANAGER")
        .map((m) => ({
          userId: m.userId,
          orgId: latestCollab.orgId,
          type: "draft" as const,
          title: `Draft v${data.version} Ready`,
          body: `${campaign?.title ?? "Campaign"} draft v${data.version} transcoded (${probe.fps}fps) and ready for review.`,
          actionLabel: "Review Studio",
          link: `/brand/collaborations/${data.collaborationId}/review`
        }));

      await transitionCollaboration({
        collaborationId: latestCollab._id,
        toStatus: "DRAFT_SUBMITTED",
        actorId: latestCollab.creatorId,
        detail: `Draft v${data.version} transcoded (${probe.durationSec}s @ ${probe.fps}fps) and submitted`,
        filter: { "drafts.version": data.version },
        set: processedFields,
        notifications: brandRecipients
      });
    } else {
      await CollaborationModel.updateOne(
        { _id: latestCollab._id, "drafts.version": data.version },
        { $set: processedFields }
      );
    }

    // Delete raw upload to conserve R2 storage budget per PRD §13
    await deps.r2.deleteObject(data.rawKey).catch((err) => {
      logger.warn({ err, rawKey: data.rawKey }, "Failed to delete raw draft upload after transcode");
    });

    publishRealtimeEvent({
      event: "draft.processed",
      userIds: [latestCollab.creatorId.toString()],
      orgIds: [latestCollab.orgId.toString()],
      data: {
        collaborationId: data.collaborationId,
        version: data.version,
        processingStatus: "READY",
        durationSec: probe.durationSec,
        fps: probe.fps
      }
    });

    return {
      previewKey,
      thumbKey,
      durationSec: probe.durationSec,
      fps: probe.fps
    };
  } catch (err) {
    logger.error(
      { err, collaborationId: data.collaborationId, version: data.version, isFinalAttempt: deps.isFinalAttempt },
      "Media transcoding failed"
    );
    if (deps.isFinalAttempt) {
      await CollaborationModel.updateOne(
        { _id: collabId, "drafts.version": data.version },
        { $set: { "drafts.$.processingStatus": "FAILED" } }
      ).catch(() => undefined);
    }
    throw err;
  } finally {
    await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export function startMediaWorker(params: { env: AppEnv; r2: R2Service }) {
  const connection = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });

  const worker = new Worker<MediaJobData>(
    MEDIA_QUEUE_NAME,
    async (job: Job<MediaJobData>) => {
      const maxAttempts = job.opts.attempts ?? 3;
      const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;
      return processMediaJob(job.data, {
        r2: params.r2,
        env: params.env,
        isFinalAttempt
      });
    },
    {
      connection,
      concurrency: 2
    }
  );

  worker.on("failed", (job, err) => {
    logger.error(
      { jobId: job?.id, attemptsMade: job?.attemptsMade, err },
      "BullMQ media job failed"
    );
  });

  return {
    worker,
    async close() {
      await worker.close();
      await connection.quit().catch(() => connection.disconnect());
    }
  };
}
