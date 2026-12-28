import { Router } from "express";
import { z } from "zod";
import {
  CAMPAIGN_STATUSES,
  CoverUploadUrlSchema,
  CreateCampaignSchema,
  UpdateCampaignSchema
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createR2Service } from "../../integrations/r2";
import { createRequireAuth, requireOrgMember, requireOrgRole } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  assertCampaignOrgAccess,
  closeBrandCampaign,
  createBrandCampaign,
  getCampaignAnalyticsSummary,
  getCampaignClickTimeseries,
  listBrandCampaigns,
  publishBrandCampaign,
  updateBrandCampaign
} from "./campaign.service";

const ListBrandCampaignsQuerySchema = z.object({
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

const TimeseriesQuerySchema = z.object({
  interval: z.enum(["day"]).default("day")
});

function sanitizeCampaign(doc: { toJSON(): unknown }) {
  const json = doc.toJSON() as Record<string, unknown>;
  delete json.conversionKey;
  return json;
}

export function createCampaignsRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);
  const r2 = createR2Service(env);

  // Register cover presigner BEFORE parameterized `/:id` routes
  router.post(
    "/cover-upload-url",
    requireAuth,
    ...requireOrgRole(["OWNER", "CAMPAIGN_MANAGER"]),
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(CoverUploadUrlSchema, req.body);
      const result = await r2.presignCoverUpload({
        orgId: req.org!._id.toString(),
        filename: payload.filename,
        contentType: payload.contentType
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/",
    requireAuth,
    ...requireOrgRole(["OWNER", "CAMPAIGN_MANAGER"]),
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(CreateCampaignSchema, req.body);
      const campaign = await createBrandCampaign(req.org!._id, payload);
      res.status(201).json({ campaign: sanitizeCampaign(campaign) });
    })
  );

  router.get(
    "/",
    requireAuth,
    requireOrgMember(),
    asyncHandler(async (req, res) => {
      const query = parseBody(ListBrandCampaignsQuerySchema, req.query);
      const result = await listBrandCampaigns({
        orgId: req.org!._id,
        status: query.status,
        q: query.q,
        page: query.page,
        limit: query.limit
      });
      res.status(200).json(result);
    })
  );

  router.get(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const campaign = await assertCampaignOrgAccess(
        String(req.params.id ?? ""),
        req.auth!
      );
      res.status(200).json({ campaign: sanitizeCampaign(campaign) });
    })
  );

  router.patch(
    "/:id",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const campaign = await assertCampaignOrgAccess(
        String(req.params.id ?? ""),
        req.auth!,
        ["OWNER", "CAMPAIGN_MANAGER"]
      );
      const payload = parseBody(UpdateCampaignSchema, req.body);
      const updated = await updateBrandCampaign(
        campaign,
        payload as Record<string, unknown>
      );
      res.status(200).json({ campaign: sanitizeCampaign(updated) });
    })
  );

  router.post(
    "/:id/publish",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const campaign = await assertCampaignOrgAccess(
        String(req.params.id ?? ""),
        req.auth!,
        ["OWNER", "CAMPAIGN_MANAGER"]
      );
      const updated = await publishBrandCampaign(campaign);
      res.status(200).json({ campaign: sanitizeCampaign(updated) });
    })
  );

  router.post(
    "/:id/close",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const campaign = await assertCampaignOrgAccess(
        String(req.params.id ?? ""),
        req.auth!,
        ["OWNER", "CAMPAIGN_MANAGER"]
      );
      const updated = await closeBrandCampaign(campaign);
      res.status(200).json({ campaign: sanitizeCampaign(updated) });
    })
  );

  router.get(
    "/:id/analytics",
    requireAuth,
    asyncHandler(async (req, res) => {
      const campaign = await assertCampaignOrgAccess(
        String(req.params.id ?? ""),
        req.auth!
      );
      const analytics = await getCampaignAnalyticsSummary(campaign);
      res.status(200).json(analytics);
    })
  );

  router.get(
    "/:id/analytics/timeseries",
    requireAuth,
    asyncHandler(async (req, res) => {
      const campaign = await assertCampaignOrgAccess(
        String(req.params.id ?? ""),
        req.auth!
      );
      const query = parseBody(TimeseriesQuerySchema, req.query);
      const series = await getCampaignClickTimeseries(campaign, query.interval);
      res.status(200).json(series);
    })
  );

  return router;
}
