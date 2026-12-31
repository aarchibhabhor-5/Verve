import { Router } from "express";
import type { AppEnv } from "../../config/env";
import { createRequireAuth } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler } from "../../utils/http";
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from "./notification.service";

/** Mounts notification feed and read-state endpoints under `/api/v1/notifications`. */
export function createNotificationsRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.get(
    "/",
    requireAuth,
    asyncHandler(async (req, res) => {
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const result = await listUserNotifications(
        req.auth!.userId,
        Number.isFinite(limit) ? limit : 20
      );
      res.status(200).json(result);
    })
  );

  router.post(
    "/read-all",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await markAllNotificationsRead(req.auth!.userId);
      res.status(200).json(result);
    })
  );

  router.post(
    "/:id/read",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await markNotificationRead({
        notificationIdRaw: String(req.params.id ?? ""),
        userIdRaw: req.auth!.userId
      });
      res.status(200).json(result);
    })
  );

  return router;
}
