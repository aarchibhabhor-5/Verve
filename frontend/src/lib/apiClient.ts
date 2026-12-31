"use client";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

function extractErrorPayload(
  raw: unknown,
  fallbackStatus: number
): { code: string; message: string; details?: unknown } {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (obj.error && typeof obj.error === "object") {
      const errObj = obj.error as Record<string, unknown>;
      return {
        code: typeof errObj.code === "string" ? errObj.code : `HTTP_${fallbackStatus}`,
        message:
          typeof errObj.message === "string"
            ? errObj.message
            : `Request failed (${fallbackStatus})`,
        details: errObj.details
      };
    }
    if (typeof obj.message === "string") {
      return { code: `HTTP_${fallbackStatus}`, message: obj.message };
    }
  }
  return {
    code: `HTTP_${fallbackStatus}`,
    message: `Request failed with status ${fallbackStatus}`
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    options.body !== undefined &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers
  });

  let parsed: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    parsed = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const err = extractErrorPayload(parsed, response.status);
    throw new ApiError(response.status, err.code, err.message, err.details);
  }

  return parsed as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "GET", cache: "no-store" });
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

export function apiPut<T>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: "PUT",
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: "PATCH",
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "DELETE" });
}

/**
 * Uploads a browser `File` to a presigned Cloudflare R2 PUT URL.
 * When local dev uses the mock `demo-local.r2.cloudflarestorage.com` host (no R2 keys configured),
 * safely skips the cross-origin network PUT so downstream `complete` endpoints still succeed.
 */
export async function uploadPresignedFile(params: {
  uploadUrl: string;
  file: File;
}): Promise<{ uploadedDirectly: boolean }> {
  if (params.uploadUrl.includes("demo-local.r2.cloudflarestorage.com")) {
    return { uploadedDirectly: false };
  }

  const res = await fetch(params.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": params.file.type || "application/octet-stream"
    },
    body: params.file
  });

  if (!res.ok) {
    throw new ApiError(
      res.status,
      "R2_UPLOAD_FAILED",
      `Failed to upload file to storage (${res.status})`
    );
  }

  return { uploadedDirectly: true };
}

/** Triggers a real browser file download using the authenticated API PDF endpoint (`?download=1`). */
export async function downloadInvoicePdf(invoiceId: string, filename: string): Promise<void> {
  const response = await fetch(`/api/v1/invoices/${encodeURIComponent(invoiceId)}/pdf?download=1`, {
    method: "GET",
    credentials: "include"
  });

  if (!response.ok) {
    const json = await response.json().catch(() => null);
    const err = extractErrorPayload(json, response.status);
    throw new ApiError(response.status, err.code, err.message, err.details);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface AuthSessionUser {
  id: string;
  email: string;
  name: string;
  accountType: "BRAND" | "CREATOR";
  currentOrgId: string | null;
  onboardingComplete?: boolean;
  creatorProfile?: {
    displayName?: string;
    tagline?: string;
    bio?: string;
    niches?: string[];
    handles?: Array<{
      platform: "YOUTUBE" | "INSTAGRAM";
      handle: string;
      followers: number;
      engagementRate: number;
      verified: boolean;
    }>;
    audience?: {
      topCities: string[];
      ageSplit: string[];
      genderSplit: string[];
    };
    portfolio?: Array<{
      title: string;
      platform: "YOUTUBE" | "INSTAGRAM";
      views?: string;
      ctrLabel?: string;
      videoUrl?: string;
    }>;
    reliabilityScore?: number;
    stats?: {
      completed: number;
      breached: number;
      onTimeDrafts: number;
      totalDrafts: number;
    };
    payoutDetails?: {
      method: "UPI" | "BANK";
      upiId?: string;
      accountHolder?: string;
      accountLast4?: string;
      ifsc?: string;
      panMasked?: string;
    };
  };
}

export interface AuthSessionPayload {
  user: AuthSessionUser;
  organization: {
    _id?: string;
    id?: string;
    name: string;
    slug: string;
    verified?: boolean;
    planTier?: string;
    productCategory?: string;
    walletBalance?: number;
    lockedBalance?: number;
  } | null;
  orgRole: "OWNER" | "CAMPAIGN_MANAGER" | "FINANCE_REVIEWER" | null;
  showBrandOpening?: boolean;
}

export function extractOrgId(
  org: AuthSessionPayload["organization"] | null | undefined
): string | null {
  return org?._id ?? org?.id ?? null;
}
