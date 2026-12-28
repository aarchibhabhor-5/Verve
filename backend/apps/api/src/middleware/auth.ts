import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AccountType, OrgRole } from "@verve/shared";
import type { AppEnv } from "../config/env";
import { OrganizationModel, type OrganizationDocument } from "../models";
import { AUTH_COOKIE_NAME, verifyAuthToken } from "../utils/jwt";
import { assertObjectId, asyncHandler } from "../utils/http";
import { AppError } from "./errorHandler";

export interface AuthenticatedContext {
  userId: string;
  accountType: AccountType;
  orgId: string | null;
  orgRole: OrgRole | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
      org?: OrganizationDocument;
      orgRole?: OrgRole;
    }
  }
}

export function extractRequestToken(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice("Bearer ".length).trim();
    return bearer.length > 0 ? bearer : null;
  }
  return null;
}

/** Attaches `req.auth` if a valid JWT exists; does not reject unauthenticated callers. */
export function createOptionalAuthMiddleware(env: AppEnv): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const rawToken = extractRequestToken(req);
    if (!rawToken) {
      next();
      return;
    }
    try {
      const claims = verifyAuthToken(rawToken, env.JWT_SECRET);
      req.auth = {
        userId: claims.sub,
        accountType: claims.accountType,
        orgId: claims.orgId,
        orgRole: claims.orgRole
      };
    } catch {
      // Ignore expired/invalid optional tokens on public endpoints
    }
    next();
  };
}

/** Verifies JWT auth cookie or Bearer token strictly, returning 401 UNAUTHORIZED when absent. */
export function createRequireAuth(env: AppEnv): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const rawToken = extractRequestToken(req);
    if (!rawToken) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }
    try {
      const claims = verifyAuthToken(rawToken, env.JWT_SECRET);
      req.auth = {
        userId: claims.sub,
        accountType: claims.accountType,
        orgId: claims.orgId,
        orgRole: claims.orgRole
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Enforces caller account type (`BRAND` or `CREATOR`). */
export function requireAccountType(accountType: AccountType): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }
    if (req.auth.accountType !== accountType) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          `This resource requires a ${accountType} account`
        )
      );
      return;
    }
    next();
  };
}

export const requireCreator: RequestHandler = requireAccountType("CREATOR");
export const requireBrandAccount: RequestHandler = requireAccountType("BRAND");

/** Verifies brand organization membership against live DB state and attaches `req.org`/`req.orgRole`. */
export function requireOrgMember(orgParamKey = "orgId"): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    if (req.auth.accountType !== "BRAND") {
      throw new AppError(403, "FORBIDDEN", "Brand organization access required");
    }

    const rawOrgId = req.params[orgParamKey] ?? req.auth.orgId ?? undefined;
    const orgId = assertObjectId(rawOrgId, orgParamKey);
    const org = await OrganizationModel.findById(orgId);
    if (!org) {
      throw new AppError(404, "ORG_NOT_FOUND", "Organization not found");
    }

    const member = org.members.find((m) => m.userId.toString() === req.auth?.userId);
    if (!member) {
      throw new AppError(403, "FORBIDDEN", "You do not belong to this organization");
    }

    req.org = org;
    req.orgRole = member.role;
    next();
  });
}

/** Verifies both organization membership and an allowed organization role. */
export function requireOrgRole(
  allowedRoles: readonly OrgRole[],
  orgParamKey = "orgId"
): RequestHandler[] {
  return [
    requireOrgMember(orgParamKey),
    (req: Request, _res: Response, next: NextFunction) => {
      if (!req.orgRole || !allowedRoles.includes(req.orgRole)) {
        next(
          new AppError(
            403,
            "FORBIDDEN",
            `Requires organization role: ${allowedRoles.join(" or ")}`
          )
        );
        return;
      }
      next();
    }
  ];
}

/** Asserts that a Creator caller owns a collaboration/creator resource. */
export function assertCreatorOwnership(resourceCreatorId: string, req: Request): void {
  if (!req.auth || req.auth.accountType !== "CREATOR" || req.auth.userId !== resourceCreatorId) {
    throw new AppError(403, "FORBIDDEN", "Creators may only access their own resources");
  }
}
