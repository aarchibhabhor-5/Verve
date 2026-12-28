import { Router } from "express";
import {
  DraftCommentCreateSchema,
  DraftCommentUpdateSchema,
  DraftDetailQuerySchema,
  DraftUploadUrlSchema
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import type { R2Service } from "../../integrations/r2";
import { createRequireAuth, requireCreator } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import type { MediaQueueDispatcher } from "../../queues/media.queue";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  addDraftComment,
  approveDraft,
  completeDraftUpload,
  deleteDraftComment,
  getDraftDetail,
  requestChangesOnDraft,
  requestDraftUploadUrl,
  updateDraftComment
} from "./draft.service";

export interface DraftRouterDeps {
  env: AppEnv;
  r2: R2Service;
  mediaQueue: MediaQueueDispatcher;
}

/** Mounts Phase 6 Draft Upload, Playback, Timeline Comment & Review Decision routes under `/api/v1`. */
export function createDraftRouter({ env, r2, mediaQueue }: DraftRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.post(
    "/collaborations/:id/drafts/upload-url",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(DraftUploadUrlSchema, req.body);
      const result = await requestDraftUploadUrl({
        collabIdRaw: String(req.params.id ?? ""),
        auth: req.auth!,
        filename: payload.filename,
        contentType: payload.contentType,
        sizeBytes: payload.sizeBytes,
        env,
        r2
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/drafts/:version/complete",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await completeDraftUpload({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        auth: req.auth!,
        env,
        r2,
        mediaQueue,
        correlationId: req.correlationId
      });
      res.status(202).json(result);
    })
  );

  router.get(
    "/collaborations/:id/drafts/:version",
    requireAuth,
    asyncHandler(async (req, res) => {
      const query = parseBody(DraftDetailQuerySchema, req.query);
      const result = await getDraftDetail({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        auth: req.auth!,
        r2,
        unresolvedOnly: query.unresolved === "true"
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/drafts/:version/comments",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(DraftCommentCreateSchema, req.body);
      const result = await addDraftComment({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        auth: req.auth!,
        input: payload
      });
      res.status(201).json(result);
    })
  );

  router.patch(
    "/collaborations/:id/drafts/:version/comments/:commentId",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(DraftCommentUpdateSchema, req.body);
      const result = await updateDraftComment({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        commentIdRaw: String(req.params.commentId ?? ""),
        auth: req.auth!,
        input: payload
      });
      res.status(200).json(result);
    })
  );

  router.delete(
    "/collaborations/:id/drafts/:version/comments/:commentId",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await deleteDraftComment({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        commentIdRaw: String(req.params.commentId ?? ""),
        auth: req.auth!
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/drafts/:version/request-changes",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await requestChangesOnDraft({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        auth: req.auth!
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/drafts/:version/approve",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await approveDraft({
        collabIdRaw: String(req.params.id ?? ""),
        versionRaw: String(req.params.version ?? ""),
        auth: req.auth!
      });
      res.status(200).json(result);
    })
  );

  return router;
}
