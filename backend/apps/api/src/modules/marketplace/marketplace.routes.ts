import { Router } from "express";
import { MarketplaceQuerySchema } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createRequireAuth } from "../../middleware/auth";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  getMarketplaceCampaignDetail,
  listMarketplaceCampaigns
} from "./marketplace.service";

export function createMarketplaceRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);

  router.get(
    "/campaigns",
    requireAuth,
    asyncHandler(async (req, res) => {
      const query = parseBody(MarketplaceQuerySchema, req.query);
      const result = await listMarketplaceCampaigns(query, req.auth!);
      res.status(200).json(result);
    })
  );

  router.get(
    "/campaigns/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const campaign = await getMarketplaceCampaignDetail(
        String(req.params.id ?? ""),
        req.auth!
      );
      res.status(200).json({ campaign });
    })
  );

  return router;
}
