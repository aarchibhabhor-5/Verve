import { Router } from "express";
import {
  AddPortfolioClipSchema,
  PortfolioUploadUrlSchema,
  UpdateCreatorProfileSchema
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import type { R2Service } from "../../integrations/r2";
import { createRequireAuth, requireCreator } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  addCreatorPortfolioClip,
  getOwnCreatorProfile,
  presignPortfolioUploadUrl,
  updateOwnCreatorProfile
} from "./creator.service";

/** Mounts Creator profile, onboarding, and portfolio media endpoints under `/api/v1/creators`. */
export function createCreatorRouter(env: AppEnv, r2: R2Service): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.get(
    "/me/profile",
    requireAuth,
    requireCreator,
    asyncHandler(async (req, res) => {
      const profile = await getOwnCreatorProfile(req.auth!.userId);
      res.status(200).json(profile);
    })
  );

  router.put(
    "/me/profile",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(UpdateCreatorProfileSchema, req.body);
      const profile = await updateOwnCreatorProfile(req.auth!.userId, payload);
      res.status(200).json(profile);
    })
  );

  router.put(
    "/me/onboarding",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(UpdateCreatorProfileSchema, req.body);
      const profile = await updateOwnCreatorProfile(req.auth!.userId, payload);
      res.status(200).json(profile);
    })
  );

  router.post(
    "/me/portfolio/upload-url",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(PortfolioUploadUrlSchema, req.body);
      const result = await presignPortfolioUploadUrl({
        userIdRaw: req.auth!.userId,
        filename: payload.filename,
        contentType: payload.contentType,
        r2
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/me/portfolio",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(AddPortfolioClipSchema, req.body);
      const profile = await addCreatorPortfolioClip(req.auth!.userId, payload);
      res.status(201).json(profile);
    })
  );

  return router;
}
