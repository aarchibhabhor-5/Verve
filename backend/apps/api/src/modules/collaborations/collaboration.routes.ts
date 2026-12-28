import { Router } from "express";
import {
  ApplicantFilterQuerySchema,
  ApplyCampaignSchema,
  ListCollaborationsQuerySchema,
  RejectCollaborationSchema
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createRequireAuth, requireCreator } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  acceptCollaboration,
  applyToCampaign,
  getPublicCreatorProfile,
  getRoleScopedCollaboration,
  listCampaignCollaborations,
  listCreatorCollaborations,
  rejectCollaboration,
  screenCampaignApplicants
} from "./collaboration.service";

/** Mounts Phase 5 Creator application, Brand applicant screening, and collaboration endpoints under `/api/v1`. */
export function createCollaborationRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.post(
    "/campaigns/:id/apply",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(ApplyCampaignSchema, req.body);
      const collaboration = await applyToCampaign(
        String(req.params.id ?? ""),
        req.auth!,
        payload
      );
      res.status(201).json({ collaboration });
    })
  );

  router.get(
    "/campaigns/:id/applicants",
    requireAuth,
    asyncHandler(async (req, res) => {
      const filters = parseBody(ApplicantFilterQuerySchema, req.query);
      const result = await screenCampaignApplicants(
        String(req.params.id ?? ""),
        req.auth!,
        filters
      );
      res.status(200).json(result);
    })
  );

  router.get(
    "/campaigns/:id/collaborations",
    requireAuth,
    asyncHandler(async (req, res) => {
      const query = parseBody(ListCollaborationsQuerySchema, req.query);
      const result = await listCampaignCollaborations(
        String(req.params.id ?? ""),
        req.auth!,
        query
      );
      res.status(200).json(result);
    })
  );

  router.get(
    "/creator/collaborations",
    requireAuth,
    requireCreator,
    asyncHandler(async (req, res) => {
      const query = parseBody(ListCollaborationsQuerySchema, req.query);
      const result = await listCreatorCollaborations(req.auth!, query);
      res.status(200).json(result);
    })
  );

  router.get(
    "/creators/:id/public-profile",
    requireAuth,
    asyncHandler(async (req, res) => {
      const profile = await getPublicCreatorProfile(String(req.params.id ?? ""));
      res.status(200).json(profile);
    })
  );

  router.get(
    "/collaborations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const collaboration = await getRoleScopedCollaboration(
        String(req.params.id ?? ""),
        req.auth!
      );
      res.status(200).json({ collaboration });
    })
  );

  router.post(
    "/collaborations/:id/accept",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await acceptCollaboration(
        String(req.params.id ?? ""),
        req.auth!,
        env
      );
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/reject",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(RejectCollaborationSchema, req.body ?? {});
      const result = await rejectCollaboration(
        String(req.params.id ?? ""),
        req.auth!,
        payload.reason
      );
      res.status(200).json(result);
    })
  );

  return router;
}
