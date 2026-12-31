import { Router, type Request, type Response } from "express";
import { RecordConversionSchema } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createRequireAuth, requireCreator } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  generateTrackingLink,
  handlePublicRedirect,
  recordConversionPostback
} from "./attribution.service";
import type { AttributionCacheStore } from "./attribution.store";

export interface AttributionRouterDeps {
  env: AppEnv;
  store: AttributionCacheStore;
  rateThresholdPerMin?: number;
  deferClickRecording?: boolean;
}

function extractClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

function sendSlugNotFound(req: Request, res: Response): void {
  if (req.accepts(["json", "html"]) === "json") {
    res.status(404).json({
      error: {
        code: "SLUG_NOT_FOUND",
        message: "Tracking link not found"
      }
    });
    return;
  }
  res
    .status(404)
    .type("html")
    .send(
      "<!doctype html><html><head><title>404 Not Found</title></head><body><h1>404 - Tracking link not found</h1></body></html>"
    );
}

/** Mounted BEFORE heavy Express middleware for sub-25ms cached redirect performance (`GET /r/:slug` & `/c/:slug`). */
export function createRedirectRouter({
  store,
  rateThresholdPerMin,
  deferClickRecording
}: Omit<AttributionRouterDeps, "env">): Router {
  const router = Router();

  const redirectHandler = async (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug ?? "");
      const uaHeader = req.headers["user-agent"];
      const refHeader = req.headers.referer ?? req.headers.referrer;

      const result = await handlePublicRedirect({
        slug,
        ip: extractClientIp(req),
        userAgent: typeof uaHeader === "string" ? uaHeader : "",
        referrer: typeof refHeader === "string" ? refHeader : "",
        store,
        rateThresholdPerMin,
        deferClickRecording
      });

      if (!result.found) {
        sendSlugNotFound(req, res);
        return;
      }

      res.statusCode = 302;
      res.setHeader("Location", result.redirectUrl);
      res.setHeader("Cache-Control", "no-store");
      res.end();
    } catch {
      sendSlugNotFound(req, res);
    }
  };

  router.get("/r/:slug", (req, res) => {
    void redirectHandler(req, res);
  });

  router.get("/c/:slug", (req, res) => {
    void redirectHandler(req, res);
  });

  return router;
}

/** Authenticated API route (`POST /api/v1/collaborations/:id/tracking-link`). */
export function createTrackingLinkRouter({
  env,
  store
}: Pick<AttributionRouterDeps, "env" | "store">): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.post(
    "/collaborations/:id/tracking-link",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await generateTrackingLink({
        collabIdRaw: String(req.params.id ?? ""),
        auth: req.auth!,
        env,
        store
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/conversions",
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(RecordConversionSchema, req.body);
      const result = await recordConversionPostback(payload);
      res.status(result.deduplicated ? 200 : 201).json(result);
    })
  );

  return router;
}
