import jwt from "jsonwebtoken";
import type { CookieOptions } from "express";
import type { AccountType, OrgRole } from "@verve/shared";
import type { AppEnv } from "../config/env";
import { AppError } from "../middleware/errorHandler";

export const AUTH_COOKIE_NAME = "verve_token";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthTokenClaims {
  sub: string;
  accountType: AccountType;
  orgId: string | null;
  orgRole: OrgRole | null;
}

export interface SocketTokenClaims {
  sub: string;
  accountType: AccountType;
  orgId: string | null;
  purpose: "socket";
}

export function signAuthToken(claims: AuthTokenClaims, secret: string): string {
  return jwt.sign(claims, secret, {
    algorithm: "HS256",
    expiresIn: "7d"
  });
}

export function verifyAuthToken(token: string, secret: string): AuthTokenClaims {
  try {
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    if (
      typeof decoded.sub !== "string" ||
      (decoded.accountType !== "BRAND" && decoded.accountType !== "CREATOR")
    ) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid authentication token payload");
    }
    return {
      sub: decoded.sub,
      accountType: decoded.accountType,
      orgId: typeof decoded.orgId === "string" ? decoded.orgId : null,
      orgRole:
        decoded.orgRole === "OWNER" ||
        decoded.orgRole === "CAMPAIGN_MANAGER" ||
        decoded.orgRole === "FINANCE_REVIEWER"
          ? decoded.orgRole
          : null
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, "UNAUTHORIZED", "Authentication token is invalid or expired");
  }
}

export function signSocketToken(
  claims: Omit<SocketTokenClaims, "purpose">,
  secret: string
): string {
  return jwt.sign({ ...claims, purpose: "socket" }, secret, {
    algorithm: "HS256",
    expiresIn: "5m"
  });
}

export function verifySocketToken(token: string, secret: string): SocketTokenClaims {
  try {
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    if (
      decoded.purpose !== "socket" ||
      typeof decoded.sub !== "string" ||
      (decoded.accountType !== "BRAND" && decoded.accountType !== "CREATOR")
    ) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid socket token");
    }
    return {
      sub: decoded.sub,
      accountType: decoded.accountType,
      orgId: typeof decoded.orgId === "string" ? decoded.orgId : null,
      purpose: "socket"
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, "UNAUTHORIZED", "Socket token is invalid or expired");
  }
}

export function getAuthCookieOptions(env: AppEnv): CookieOptions {
  let isCrossOriginProd = false;
  if (env.NODE_ENV === "production") {
    try {
      isCrossOriginProd = new URL(env.WEB_ORIGIN).origin !== new URL(env.API_ORIGIN).origin;
    } catch {
      isCrossOriginProd = false;
    }
  }
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: isCrossOriginProd ? "none" : "lax",
    path: "/",
    maxAge: SEVEN_DAYS_MS
  };
}
