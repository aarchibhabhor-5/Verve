export const ACCOUNT_TYPES = ["BRAND", "CREATOR"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ORG_ROLES = ["OWNER", "CAMPAIGN_MANAGER", "FINANCE_REVIEWER"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const PLAN_TIERS = ["FREE", "PRO", "SCALE"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const SOCIAL_PLATFORMS = ["YOUTUBE", "INSTAGRAM"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const LIVE_PLATFORMS = ["YOUTUBE", "INSTAGRAM", "DEMO"] as const;
export type LivePlatform = (typeof LIVE_PLATFORMS)[number];

export const CAMPAIGN_STATUSES = [
  "DRAFT",
  "OPEN",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED"
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const COMPENSATION_TYPES = [
  "FIXED",
  "AFFILIATE_CPC",
  "BARTER_CASH"
] as const;
export type CompensationType = (typeof COMPENSATION_TYPES)[number];

export const DELIVERABLE_TYPES = ["REEL", "SHORT", "STORY", "POST"] as const;
export type DeliverableType = (typeof DELIVERABLE_TYPES)[number];

export const FOLLOWER_TIERS = ["NANO", "MICRO", "MID"] as const;
export type FollowerTier = (typeof FOLLOWER_TIERS)[number];

export const CREATOR_NICHES = [
  "Skincare",
  "Lifestyle",
  "Fitness",
  "Streetwear",
  "Tech",
  "Food & Coffee"
] as const;
export type CreatorNiche = (typeof CREATOR_NICHES)[number];

export const COLLABORATION_STATUSES = [
  "APPLIED",
  "ACCEPTED",
  "DRAFT_SUBMITTED",
  "CHANGES_REQUESTED",
  "APPROVED_TO_POST",
  "LIVE_MONITORING",
  "BREACHED",
  "COMPLETED",
  "REJECTED",
  "RELEASED"
] as const;
export type CollaborationStatus = (typeof COLLABORATION_STATUSES)[number];

export const DRAFT_PROCESSING_STATUSES = [
  "PENDING",
  "PROCESSING",
  "READY",
  "FAILED"
] as const;
export type DraftProcessingStatus = (typeof DRAFT_PROCESSING_STATUSES)[number];

export const DRAFT_DECISIONS = [
  "PENDING",
  "CHANGES_REQUESTED",
  "APPROVED"
] as const;
export type DraftDecision = (typeof DRAFT_DECISIONS)[number];

export const VERIFICATION_OUTCOMES = [
  "OK",
  "DELETED",
  "PRIVATE",
  "NON_COMPLIANT",
  "TRANSIENT_ERROR"
] as const;
export type VerificationOutcome = (typeof VERIFICATION_OUTCOMES)[number];

export const BREACH_RESOLUTIONS = ["REFUNDED", "RELEASED"] as const;
export type BreachResolution = (typeof BREACH_RESOLUTIONS)[number];

export const INVOICE_STATUSES = ["LOCKED", "UNLOCKED", "PAID", "VOID"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const WALLET_TX_TYPES = [
  "DEPOSIT",
  "ESCROW_LOCK",
  "ESCROW_RELEASE",
  "PAYOUT",
  "REFUND"
] as const;
export type WalletTxType = (typeof WALLET_TX_TYPES)[number];

export const NOTIFICATION_TYPES = [
  "revision",
  "verify",
  "payout",
  "accepted",
  "breach",
  "draft",
  "settle"
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const PAYOUT_METHODS = ["UPI", "BANK"] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

export const PRODUCT_SHIPPING_PREFERENCES = [
  "NEED_PRODUCT",
  "HAVE_PRODUCT"
] as const;
export type ProductShippingPreference = (typeof PRODUCT_SHIPPING_PREFERENCES)[number];

export const RATE_PREFERENCES = ["ACCEPT_OFFER", "COUNTER_QUOTE"] as const;
export type RatePreference = (typeof RATE_PREFERENCES)[number];

/** Maps raw follower counts into Verve screening tiers per PRD §8.3. */
export function classifyFollowerTier(followers: number): FollowerTier {
  if (followers < 10_000) return "NANO";
  if (followers < 50_000) return "MICRO";
  return "MID";
}
