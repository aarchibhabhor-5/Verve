import { Router } from "express";
import { LoginSchema, RegisterSchema } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createRequireAuth } from "../../middleware/auth";
import { createAuthRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import { AUTH_COOKIE_NAME, getAuthCookieOptions } from "../../utils/jwt";
import {
  getAuthenticatedProfile,
  issueSocketAuthToken,
  loginUser,
  registerUser
} from "./auth.service";

export function createAuthRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const authLimiter = createAuthRateLimiter(env);

  router.post(
    "/register",
    authLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(RegisterSchema, req.body);
      const result = await registerUser(payload, env);

      res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions(env));
      res.status(201).json({
        user: result.user,
        organization: result.organization,
        orgRole: result.orgRole,
        showBrandOpening: result.showBrandOpening
      });
    })
  );

  router.post(
    "/login",
    authLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(LoginSchema, req.body);
      const result = await loginUser(payload.email, payload.password, env);

      res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions(env));
      res.status(200).json({
        user: result.user,
        organization: result.organization,
        orgRole: result.orgRole,
        showBrandOpening: result.showBrandOpening
      });
    })
  );

  router.post("/logout", (_req, res) => {
    const cookieOpts = getAuthCookieOptions(env);
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: cookieOpts.httpOnly,
      secure: cookieOpts.secure,
      sameSite: cookieOpts.sameSite,
      path: cookieOpts.path
    });
    res.status(200).json({ ok: true });
  });

  router.get(
    "/me",
    requireAuth,
    asyncHandler(async (req, res) => {
      const profile = await getAuthenticatedProfile(req.auth!.userId);
      res.status(200).json(profile);
    })
  );

  router.get(
    "/socket-token",
    requireAuth,
    asyncHandler(async (req, res) => {
      const socketPayload = await issueSocketAuthToken(req.auth!.userId, env);
      res.status(200).json(socketPayload);
    })
  );

  return router;
}
