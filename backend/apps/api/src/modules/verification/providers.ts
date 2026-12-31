import type { LivePlatform, VerificationOutcome } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { DemoPostModel } from "../../models";

export interface PostRequirements {
  mentions: string[];
  hashtags: string[];
}

export interface PostCheckResult {
  outcome: VerificationOutcome;
  captionMatched: boolean;
  httpStatus: number;
  detail: string;
  failureReasons?: string[];
}

export interface PostProvider {
  readonly platform: LivePlatform;
  check(url: string, requirements: PostRequirements): Promise<PostCheckResult>;
}

/** Case-insensitively verifies all required mentions, hashtags, and `#ad` disclosure tag. */
export function evaluateCaptionCompliance(
  rawText: string,
  requirements: PostRequirements
): { matched: boolean; failureReasons: string[] } {
  const lower = rawText.toLowerCase();
  const reasons: string[] = [];

  for (const mention of requirements.mentions) {
    const token = mention.trim().toLowerCase();
    if (token && !lower.includes(token)) {
      reasons.push(`Missing required mention: ${mention}`);
    }
  }

  for (const tag of requirements.hashtags) {
    const token = tag.trim().toLowerCase();
    if (token && !lower.includes(token)) {
      reasons.push(`Missing required hashtag: ${tag}`);
    }
  }

  if (!lower.includes("#ad")) {
    reasons.push("Missing mandatory disclosure hashtag: #ad");
  }

  return {
    matched: reasons.length === 0,
    failureReasons: reasons
  };
}

/** Normalizes standard YouTube watch, youtu.be share, and Shorts URLs into a video ID. */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        const v = parsed.searchParams.get("v");
        return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? v : null;
      }
      const parts = parsed.pathname.split("/").filter(Boolean);
      if ((parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") && parts[1]) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function extractDemoPostId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const match = parsed.pathname.match(/\/demo-post\/([a-zA-Z0-9_-]{2,64})\/?$/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function detectLivePlatform(rawUrl: string): LivePlatform | null {
  if (extractDemoPostId(rawUrl)) return "DEMO";
  if (extractYouTubeVideoId(rawUrl)) return "YOUTUBE";
  try {
    const host = new URL(rawUrl).hostname.replace(/^www\./, "").toLowerCase();
    if (host === "instagram.com" || host === "instagr.am") {
      return "INSTAGRAM";
    }
    return null;
  } catch {
    return null;
  }
}

const YOUTUBE_CACHE_TTL_MS = 30_000;

interface YouTubeApiResponse {
  items?: Array<{
    snippet?: { title?: string; description?: string };
    status?: { privacyStatus?: string };
  }>;
}

export type FetchLike = typeof fetch;

/**
 * Adapter checking public YouTube videos & Shorts via YouTube Data API v3 (`videos.list`),
 * caching API lookups for up to 30 seconds to protect quota.
 */
export class YouTubeProvider implements PostProvider {
  public readonly platform = "YOUTUBE" as const;
  private readonly apiKey: string;
  private readonly fetchImpl: FetchLike;
  private readonly cache = new Map<
    string,
    { expiresAt: number; payload: { outcome: "OK" | "DELETED" | "PRIVATE"; text: string; httpStatus: number; detail: string } }
  >();

  constructor(params: { apiKey: string; fetchImpl?: FetchLike }) {
    this.apiKey = params.apiKey;
    this.fetchImpl = params.fetchImpl ?? fetch;
  }

  public clearCache(): void {
    this.cache.clear();
  }

  public async check(url: string, requirements: PostRequirements): Promise<PostCheckResult> {
    const videoId = extractYouTubeVideoId(url);
    if (!videoId) {
      return {
        outcome: "NON_COMPLIANT",
        captionMatched: false,
        httpStatus: 400,
        detail: "Invalid YouTube URL format",
        failureReasons: ["Invalid YouTube watch or Shorts URL"]
      };
    }

    if (!this.apiKey) {
      return {
        outcome: "TRANSIENT_ERROR",
        captionMatched: false,
        httpStatus: 503,
        detail: "YOUTUBE_API_KEY is not configured"
      };
    }

    const cached = this.cache.get(videoId);
    let base: { outcome: "OK" | "DELETED" | "PRIVATE"; text: string; httpStatus: number; detail: string };

    if (cached && Date.now() < cached.expiresAt) {
      base = cached.payload;
    } else {
      const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(
        videoId
      )}&key=${encodeURIComponent(this.apiKey)}`;

      let response: Response;
      try {
        response = await this.fetchImpl(apiUrl);
      } catch (err) {
        return {
          outcome: "TRANSIENT_ERROR",
          captionMatched: false,
          httpStatus: 503,
          detail: err instanceof Error ? err.message : "YouTube network error"
        };
      }

      if (response.status === 429 || response.status >= 500) {
        return {
          outcome: "TRANSIENT_ERROR",
          captionMatched: false,
          httpStatus: response.status,
          detail: `YouTube API returned transient HTTP ${response.status}`
        };
      }

      if (!response.ok) {
        return {
          outcome: "TRANSIENT_ERROR",
          captionMatched: false,
          httpStatus: response.status,
          detail: `YouTube API error HTTP ${response.status}`
        };
      }

      const data = (await response.json()) as YouTubeApiResponse;
      const item = data.items?.[0];
      if (!item) {
        base = {
          outcome: "DELETED",
          text: "",
          httpStatus: 404,
          detail: "YouTube video not found or deleted"
        };
      } else if (item.status?.privacyStatus !== "public") {
        base = {
          outcome: "PRIVATE",
          text: "",
          httpStatus: 200,
          detail: `Video privacyStatus is ${item.status?.privacyStatus ?? "private"}`
        };
      } else {
        const combined = `${item.snippet?.title ?? ""}\n${item.snippet?.description ?? ""}`;
        base = {
          outcome: "OK",
          text: combined,
          httpStatus: 200,
          detail: "YouTube post public and verified"
        };
      }

      this.cache.set(videoId, {
        expiresAt: Date.now() + YOUTUBE_CACHE_TTL_MS,
        payload: base
      });
    }

    if (base.outcome === "DELETED") {
      return {
        outcome: "DELETED",
        captionMatched: false,
        httpStatus: base.httpStatus,
        detail: base.detail,
        failureReasons: [base.detail]
      };
    }

    if (base.outcome === "PRIVATE") {
      return {
        outcome: "PRIVATE",
        captionMatched: false,
        httpStatus: base.httpStatus,
        detail: base.detail,
        failureReasons: [base.detail]
      };
    }

    const compliance = evaluateCaptionCompliance(base.text, requirements);
    if (!compliance.matched) {
      return {
        outcome: "NON_COMPLIANT",
        captionMatched: false,
        httpStatus: 200,
        detail: compliance.failureReasons.join("; "),
        failureReasons: compliance.failureReasons
      };
    }

    return {
      outcome: "OK",
      captionMatched: true,
      httpStatus: 200,
      detail: "Public post verified with required mentions and #ad tag"
    };
  }
}

/** Controlled Demo target checking MongoDB DemoPost state backing public `GET /demo-post/:id`. */
export class DemoProvider implements PostProvider {
  public readonly platform = "DEMO" as const;

  public async check(url: string, requirements: PostRequirements): Promise<PostCheckResult> {
    const postId = extractDemoPostId(url);
    if (!postId) {
      return {
        outcome: "NON_COMPLIANT",
        captionMatched: false,
        httpStatus: 400,
        detail: "Invalid /demo-post/:id URL",
        failureReasons: ["Invalid demo post URL"]
      };
    }

    const post = await DemoPostModel.findOne({ postId });
    if (!post || post.deleted) {
      return {
        outcome: "DELETED",
        captionMatched: false,
        httpStatus: 404,
        detail: "Demo post deleted (404)",
        failureReasons: ["Post returned 404 (deleted)"]
      };
    }

    if (post.privacyStatus !== "public") {
      return {
        outcome: "PRIVATE",
        captionMatched: false,
        httpStatus: 403,
        detail: "Demo post set to private",
        failureReasons: ["Post is private"]
      };
    }

    const combined = `${post.title}\n${post.caption}`;
    const compliance = evaluateCaptionCompliance(combined, requirements);
    if (!compliance.matched) {
      return {
        outcome: "NON_COMPLIANT",
        captionMatched: false,
        httpStatus: 200,
        detail: compliance.failureReasons.join("; "),
        failureReasons: compliance.failureReasons
      };
    }

    return {
      outcome: "OK",
      captionMatched: true,
      httpStatus: 200,
      detail: "Demo post returned 200 OK with compliant caption"
    };
  }
}

/** Best-effort Instagram checker gated strictly behind `ENABLE_INSTAGRAM=true`. */
export class InstagramProvider implements PostProvider {
  public readonly platform = "INSTAGRAM" as const;
  private readonly enabled: boolean;
  private readonly fetchImpl: FetchLike;

  constructor(params: { enabled: boolean; fetchImpl?: FetchLike }) {
    this.enabled = params.enabled;
    this.fetchImpl = params.fetchImpl ?? fetch;
  }

  public async check(url: string, requirements: PostRequirements): Promise<PostCheckResult> {
    if (!this.enabled) {
      return {
        outcome: "NON_COMPLIANT",
        captionMatched: false,
        httpStatus: 400,
        detail: "Instagram verification is disabled (set ENABLE_INSTAGRAM=true)",
        failureReasons: ["Instagram verification is disabled via feature flag"]
      };
    }

    try {
      const response = await this.fetchImpl(url);
      if (response.status === 404) {
        return {
          outcome: "DELETED",
          captionMatched: false,
          httpStatus: 404,
          detail: "Instagram post returned 404",
          failureReasons: ["Instagram post not found"]
        };
      }
      if (response.status === 429 || response.status >= 500) {
        return {
          outcome: "TRANSIENT_ERROR",
          captionMatched: false,
          httpStatus: response.status,
          detail: `Instagram transient HTTP ${response.status}`
        };
      }
      const html = await response.text();
      const compliance = evaluateCaptionCompliance(html, requirements);
      if (!compliance.matched) {
        return {
          outcome: "NON_COMPLIANT",
          captionMatched: false,
          httpStatus: response.status,
          detail: compliance.failureReasons.join("; "),
          failureReasons: compliance.failureReasons
        };
      }
      return {
        outcome: "OK",
        captionMatched: true,
        httpStatus: response.status,
        detail: "Instagram metadata verified"
      };
    } catch (err) {
      return {
        outcome: "TRANSIENT_ERROR",
        captionMatched: false,
        httpStatus: 503,
        detail: err instanceof Error ? err.message : "Instagram network error"
      };
    }
  }
}

export interface ProviderRegistry {
  YOUTUBE: PostProvider;
  DEMO: PostProvider;
  INSTAGRAM: PostProvider;
}

export function createDefaultProviderRegistry(
  env: AppEnv,
  fetchImpl?: FetchLike
): ProviderRegistry {
  return {
    YOUTUBE: new YouTubeProvider({ apiKey: env.YOUTUBE_API_KEY, fetchImpl }),
    DEMO: new DemoProvider(),
    INSTAGRAM: new InstagramProvider({ enabled: env.ENABLE_INSTAGRAM, fetchImpl })
  };
}
