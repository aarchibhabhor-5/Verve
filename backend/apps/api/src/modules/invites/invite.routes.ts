import { Router } from "express";
import { AcceptInviteSchema } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createOptionalAuthMiddleware } from "../../middleware/auth";
import { createAuthRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import { AUTH_COOKIE_NAME, getAuthCookieOptions } from "../../utils/jwt";
import { acceptInviteToken, inspectInviteToken } from "./invite.service";

export function createInviteRouter(env: AppEnv): Router {
  const router = Router();
  const optionalAuth = createOptionalAuthMiddleware(env);
  const authLimiter = createAuthRateLimiter(env);

  router.get(
    "/:token",
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? "");
      const info = await inspectInviteToken(token);
      res.status(200).json(info);
    })
  );

  router.post(
    "/:token/accept",
    authLimiter,
    optionalAuth,
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? "");
      const payload = parseBody(AcceptInviteSchema, req.body);
      const result = await acceptInviteToken(token, payload, req.auth, env);

      res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions(env));
      res.status(200).json({
        user: result.user,
        organization: result.organization,
        orgRole: result.orgRole
      });
    })
  );

  return router;
}
