import { Router } from "express";
import {
  DemoPostCreateSchema,
  DemoPostUpdateSchema,
  ResolveBreachSchema,
  SubmitLivePostSchema
} from "@verve/shared";
import type { AppEnv } from "../../config/env";
import type { R2Service } from "../../integrations/r2";
import { createRequireAuth, requireCreator } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import type { LifecycleQueueDispatcher } from "../../queues/lifecycle.queues";
import { asyncHandler, parseBody } from "../../utils/http";
import type { AttributionCacheStore } from "../attribution/attribution.store";
import type { ProviderRegistry } from "./providers";
import {
  createDemoPost,
  deleteDemoPost,
  getPublicDemoPost,
  resolveBreach,
  submitLivePost,
  updateDemoPost,
  verifyCollaborationNow
} from "./verification.service";

export interface VerificationRouterDeps {
  env: AppEnv;
  lifecycleQueues: LifecycleQueueDispatcher;
  providers?: ProviderRegistry;
  r2: R2Service;
  attributionStore?: AttributionCacheStore;
}

function assertDemoModeEnabled(env: AppEnv): void {
  if (!env.DEMO_MODE) {
    throw new AppError(404, "NOT_FOUND", "Demo mode endpoints are disabled");
  }
}

/** Public `/demo-post/:id` router active when `DEMO_MODE=true`. */
export function createPublicDemoPostRouter(env: AppEnv): Router {
  const router = Router();

  router.get(
    "/demo-post/:id",
    asyncHandler(async (req, res) => {
      assertDemoModeEnabled(env);
      const post = await getPublicDemoPost(String(req.params.id ?? ""));
      if (!post) {
        res.status(404).json({
          error: { code: "DEMO_POST_DELETED", message: "Demo post not found or deleted" }
        });
        return;
      }
      if (post.privacyStatus !== "public") {
        res.status(403).json({
          error: { code: "DEMO_POST_PRIVATE", message: "Demo post is set to private" }
        });
        return;
      }
      res.status(200).json(post);
    })
  );

  return router;
}

/** Mounts Phase 8 live post verification, breach resolution, and demo APIs under `/api/v1`. */
export function createVerificationRouter(deps: VerificationRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.env);
  const writeLimiter = createWriteRateLimiter(deps.env);

  router.post(
    "/collaborations/:id/live-post",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(SubmitLivePostSchema, req.body);
      const result = await submitLivePost({
        collabIdRaw: String(req.params.id ?? ""),
        url: payload.url,
        auth: req.auth!,
        deps
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/verify-now",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await verifyCollaborationNow({
        collabIdRaw: String(req.params.id ?? ""),
        auth: req.auth!,
        deps
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/collaborations/:id/resolve-breach",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(ResolveBreachSchema, req.body);
      const result = await resolveBreach({
        collabIdRaw: String(req.params.id ?? ""),
        action: payload.action,
        auth: req.auth!,
        deps
      });
      res.status(200).json(result);
    })
  );

  router.post(
    "/demo/posts",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      assertDemoModeEnabled(deps.env);
      const payload = parseBody(DemoPostCreateSchema, req.body);
      const post = await createDemoPost({ ...payload, env: deps.env });
      res.status(201).json({ post });
    })
  );

  router.post(
    "/demo/posts/:id/delete",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      assertDemoModeEnabled(deps.env);
      const post = await deleteDemoPost(String(req.params.id ?? ""));
      res.status(200).json({ post });
    })
  );

  router.patch(
    "/demo/posts/:id",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      assertDemoModeEnabled(deps.env);
      const payload = parseBody(DemoPostUpdateSchema, req.body);
      const post = await updateDemoPost(String(req.params.id ?? ""), payload);
      res.status(200).json({ post });
    })
  );

  return router;
}
