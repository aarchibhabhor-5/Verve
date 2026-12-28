import { rateLimit } from "express-rate-limit";
import type { RequestHandler } from "express";
import type { AppEnv } from "../config/env";

function createJsonRateLimitHandler(message: string) {
  return (_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message
      }
    });
  };
}

/** Rate limiter for authentication and invite-acceptance routes. */
export function createAuthRateLimiter(env: AppEnv): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === "test" ? 1000 : 40,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createJsonRateLimitHandler("Too many authentication attempts. Please try again shortly.")
  });
}

/** General write-route limiter protecting state-changing endpoints from abuse. */
export function createWriteRateLimiter(env: AppEnv): RequestHandler {
  return rateLimit({
    windowMs: 60 * 1000,
    max: env.NODE_ENV === "test" ? 2000 : 120,
    standardHeaders: true,
    legacyHeaders: false,
    handler: createJsonRateLimitHandler("Too many write requests. Slow down and retry.")
  });
}
