import { Router } from "express";
import type { AppEnv } from "../../config/env";
import {
  createRequireAuth,
  requireCreator,
  requireOrgMember
} from "../../middleware/auth";
import { asyncHandler } from "../../utils/http";
import {
  getBrandDashboardData,
  getCreatorDashboardData,
  getCreatorEarningsData
} from "./dashboard.service";

/** Mounts aggregated Brand & Creator dashboard and earnings APIs under `/api/v1`. */
export function createDashboardRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);

  router.get(
    "/brand/dashboard",
    requireAuth,
    requireOrgMember(),
    asyncHandler(async (req, res) => {
      const data = await getBrandDashboardData(req.org!, {
        ...req.auth!,
        orgRole: req.orgRole ?? req.auth!.orgRole
      });
      res.status(200).json(data);
    })
  );

  router.get(
    "/creator/dashboard",
    requireAuth,
    requireCreator,
    asyncHandler(async (req, res) => {
      const data = await getCreatorDashboardData(req.auth!, env);
      res.status(200).json(data);
    })
  );

  router.get(
    "/creator/earnings",
    requireAuth,
    requireCreator,
    asyncHandler(async (req, res) => {
      const data = await getCreatorEarningsData(req.auth!, env);
      res.status(200).json(data);
    })
  );

  return router;
}
