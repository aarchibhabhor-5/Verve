import { Router } from "express";
import { z } from "zod";
import { InviteMemberSchema, UpdateMemberRoleSchema } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import {
  requireBrandAccount,
  requireOrgMember,
  requireOrgRole,
  createRequireAuth
} from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  createOrganizationForBrandUser,
  inviteOrgTeammate,
  listOrganizationMembers,
  removeOrgMember,
  updateOrgMemberRole,
  updateOrganizationProfile
} from "./org.service";

const CreateOrgBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .min(2)
    .max(60)
    .optional(),
  productCategory: z.string().trim().min(2).max(80).optional()
});

const PatchOrgBodySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  productCategory: z.string().trim().min(2).max(80).optional()
});

export function createOrgRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.post(
    "/",
    requireAuth,
    requireBrandAccount,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(CreateOrgBodySchema, req.body);
      const org = await createOrganizationForBrandUser(req.auth!.userId, payload);
      res.status(201).json({ organization: org });
    })
  );

  router.get(
    "/:orgId",
    requireAuth,
    requireOrgMember(),
    asyncHandler(async (req, res) => {
      res.status(200).json({ organization: req.org, orgRole: req.orgRole });
    })
  );

  router.patch(
    "/:orgId",
    requireAuth,
    ...requireOrgRole(["OWNER"]),
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(PatchOrgBodySchema, req.body);
      const updated = await updateOrganizationProfile(req.org!, payload);
      res.status(200).json({ organization: updated });
    })
  );

  router.get(
    "/:orgId/members",
    requireAuth,
    requireOrgMember(),
    asyncHandler(async (req, res) => {
      const roster = await listOrganizationMembers(req.org!);
      res.status(200).json(roster);
    })
  );

  router.post(
    "/:orgId/invites",
    requireAuth,
    ...requireOrgRole(["OWNER"]),
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(InviteMemberSchema, req.body);
      const invite = await inviteOrgTeammate(req.org!, req.auth!.userId, payload, env);
      res.status(201).json({ invite });
    })
  );

  router.patch(
    "/:orgId/members/:userId",
    requireAuth,
    ...requireOrgRole(["OWNER"]),
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(UpdateMemberRoleSchema, req.body);
      const updated = await updateOrgMemberRole(
        req.org!,
        String(req.params.userId ?? ""),
        payload.role
      );
      res.status(200).json({ member: updated });
    })
  );

  router.delete(
    "/:orgId/members/:userId",
    requireAuth,
    ...requireOrgRole(["OWNER"]),
    writeLimiter,
    asyncHandler(async (req, res) => {
      await removeOrgMember(req.org!, String(req.params.userId ?? ""));
      res.status(200).json({ ok: true });
    })
  );

  return router;
}
