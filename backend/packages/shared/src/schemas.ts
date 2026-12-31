import { z } from "zod";
import {
  COLLABORATION_STATUSES,
  COMPENSATION_TYPES,
  DELIVERABLE_TYPES,
  FOLLOWER_TIERS,
  ORG_ROLES,
  PAYOUT_METHODS,
  PRODUCT_SHIPPING_PREFERENCES,
  RATE_PREFERENCES,
  SOCIAL_PLATFORMS
} from "./enums";

const EmailSchema = z.string().trim().toLowerCase().email("Valid email address is required");
const PasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long");

const SlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
  .min(2)
  .max(60);

const NonNegativeIntPaise = z.number().int("Money must be integer paise").min(0);
const PositiveIntPaise = z.number().int("Money must be integer paise").positive();

export const RegisterBrandSchema = z.object({
  accountType: z.literal("BRAND"),
  name: z.string().trim().min(2).max(100),
  email: EmailSchema,
  password: PasswordSchema,
  orgName: z.string().trim().min(2).max(100),
  orgSlug: SlugSchema.optional(),
  productCategory: z.string().trim().min(2).max(80).default("Skincare & Beauty")
});

export const RegisterCreatorSchema = z.object({
  accountType: z.literal("CREATOR"),
  name: z.string().trim().min(2).max(100),
  email: EmailSchema,
  password: PasswordSchema,
  handle: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .transform((h) => (h.startsWith("@") ? h : `@${h}`)),
  primaryNiche: z.string().trim().min(2).max(60)
});

export const RegisterSchema = z.discriminatedUnion("accountType", [
  RegisterBrandSchema,
  RegisterCreatorSchema
]);

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, "Password is required")
});

export const InviteMemberSchema = z.object({
  email: EmailSchema,
  role: z.enum(ORG_ROLES)
});

export const UpdateMemberRoleSchema = z.object({
  role: z.enum(ORG_ROLES)
});

export const AcceptInviteSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("new_user"),
    name: z.string().trim().min(2).max(100),
    password: PasswordSchema
  }),
  z.object({
    mode: z.literal("existing_user")
  })
]);

export const CampaignDeliverableSchema = z.object({
  type: z.enum(DELIVERABLE_TYPES),
  count: z.number().int().min(1).max(20),
  durationNote: z.string().trim().max(160).optional()
});

export const CoverUploadUrlSchema = z.object({
  filename: z
    .string()
    .trim()
    .regex(/\.(jpe?g|png)$/i, "Only .jpeg, .png, and .jpg image files are supported"),
  contentType: z.enum(["image/jpeg", "image/png"]),
  sizeBytes: z.number().int().min(1).max(5 * 1024 * 1024, "Cover image must be <= 5 MB")
});

export const CreateCampaignSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    productCategory: z.string().trim().min(2).max(80),
    targetAudience: z.string().trim().min(2).max(200),
    niches: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
    briefMarkdown: z.string().trim().min(10).max(12_000),
    coverImage: z.string().trim().min(1).max(1000).optional(),
    coverKey: z.string().trim().max(300).optional(),
    deliverables: z.array(CampaignDeliverableSchema).min(1).max(10),
    requiredTags: z.object({
      mentions: z.array(z.string().trim().min(1).max(60)).default([]),
      hashtags: z.array(z.string().trim().min(1).max(60)).default(["#ad"])
    }),
    compensationType: z.enum(COMPENSATION_TYPES),
    payoutPerCreator: PositiveIntPaise,
    cpcRate: NonNegativeIntPaise.default(0),
    maxBonusPerCreator: NonNegativeIntPaise.default(0),
    barterDescription: z.string().trim().max(300).optional(),
    targetUrl: z.string().trim().url(),
    liveDurationDays: z.number().int().min(1).max(30).default(3),
    draftTurnaroundDays: z.number().int().min(1).max(30).default(7),
    applicationDeadline: z.coerce.date(),
    slots: z.number().int().min(1).max(100),
    budgetTotal: PositiveIntPaise
  })
  .superRefine((data, ctx) => {
    const perCreatorLock =
      data.compensationType === "AFFILIATE_CPC"
        ? data.payoutPerCreator + data.maxBonusPerCreator
        : data.payoutPerCreator;
    const minRequiredBudget = perCreatorLock * data.slots;
    if (data.budgetTotal < minRequiredBudget) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["budgetTotal"],
        message: `budgetTotal (${data.budgetTotal} paise) must be >= slots × lock per creator (${minRequiredBudget} paise)`
      });
    }
    if (data.compensationType === "FIXED" && (data.cpcRate !== 0 || data.maxBonusPerCreator !== 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cpcRate"],
        message: "FIXED campaigns cannot configure cpcRate or maxBonusPerCreator"
      });
    }
  });

export const UpdateCampaignSchema = CreateCampaignSchema.innerType().partial();

/** Matches all 10 creator application specification fields in FRONTEND_PRD.md §6.2. */
export const ApplyCampaignSchema = z
  .object({
    pitch: z.string().trim().min(10, "Pitch must be at least 10 characters").max(3000),
    selectedPlatform: z.string().trim().min(2).max(120),
    contentFormat: z.string().trim().min(2).max(120),
    proposedTurnaroundDays: z.number().int().min(1).max(30),
    publishWindow: z.string().trim().min(2).max(120),
    featuredClipId: z.string().trim().max(120).optional(),
    shippingPreference: z.enum(PRODUCT_SHIPPING_PREFERENCES).default("NEED_PRODUCT"),
    ratePreference: z.enum(RATE_PREFERENCES).default("ACCEPT_OFFER"),
    counterQuotePaise: PositiveIntPaise.optional(),
    usageRightsAccepted: z.boolean().default(true),
    complianceConfirmed: z.literal(true, {
      errorMap: () => ({ message: "Mandatory #ad and live duration lock confirmation is required" })
    })
  })
  .superRefine((data, ctx) => {
    if (data.ratePreference === "COUNTER_QUOTE" && !data.counterQuotePaise) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["counterQuotePaise"],
        message: "counterQuotePaise is required when ratePreference is COUNTER_QUOTE"
      });
    }
  });

export const DraftUploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.literal("video/mp4"),
  sizeBytes: z.number().int().min(1)
});

export const DraftCommentCreateSchema = z.object({
  timestampSec: z.number().min(0).max(3600),
  text: z.string().trim().min(1).max(1000)
});

export const DraftCommentUpdateSchema = z
  .object({
    text: z.string().trim().min(1).max(1000).optional(),
    resolved: z.boolean().optional()
  })
  .refine((v) => v.text !== undefined || v.resolved !== undefined, {
    message: "Provide text or resolved status to update"
  });

export const DraftDetailQuerySchema = z.object({
  unresolved: z.enum(["true", "false"]).optional()
});

export const SubmitLivePostSchema = z.object({
  url: z.string().trim().url()
});

export const ResolveBreachSchema = z.object({
  action: z.enum(["REFUND", "RELEASE"])
});

export const DemoPostCreateSchema = z.object({
  title: z.string().trim().min(1).max(160).default("Demo Sponsored Short"),
  caption: z.string().trim().min(1).max(3000),
  privacyStatus: z.enum(["public", "private"]).default("public")
});

export const DemoPostUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  caption: z.string().trim().min(1).max(3000).optional(),
  privacyStatus: z.enum(["public", "private"]).optional(),
  deleted: z.boolean().optional()
});

export const WalletDepositSchema = z.object({
  amountPaise: z.number().int().min(100_000, "Minimum simulated deposit is ₹1,000")
});

export const UpdateCreatorProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().max(180).default(""),
  bio: z.string().trim().max(1500).default(""),
  niches: z.array(z.string().trim().min(1).max(50)).min(1).max(8),
  handles: z
    .array(
      z.object({
        platform: z.enum(SOCIAL_PLATFORMS),
        handle: z.string().trim().min(2).max(80),
        url: z.string().trim().url().optional(),
        followers: z.number().int().min(0),
        engagementRate: z.number().min(0).max(100),
        verified: z.boolean().default(true)
      })
    )
    .optional(),
  audience: z
    .object({
      topCities: z.array(z.string().trim().min(1)).default([]),
      ageSplit: z.array(z.string().trim().min(1)).default([]),
      genderSplit: z.array(z.string().trim().min(1)).default([])
    })
    .optional(),
  payoutDetails: z
    .object({
      method: z.enum(PAYOUT_METHODS),
      upiId: z.string().trim().max(100).optional(),
      accountHolder: z.string().trim().max(100).optional(),
      accountLast4: z.string().trim().regex(/^\d{4}$/).optional(),
      ifsc: z.string().trim().max(20).optional(),
      panMasked: z.string().trim().max(15).optional()
    })
    .optional()
});

export const PortfolioUploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.enum(["video/mp4", "image/jpeg", "image/png"]),
  sizeBytes: z.number().int().min(1).max(100 * 1024 * 1024)
});

export const AddPortfolioClipSchema = z.object({
  title: z.string().trim().min(2).max(140),
  platform: z.enum(SOCIAL_PLATFORMS),
  views: z.string().trim().max(40).optional(),
  ctrLabel: z.string().trim().max(40).optional(),
  videoUrl: z.string().trim().max(1000).optional(),
  thumbUrl: z.string().trim().max(1000).optional()
});

export const RecordConversionSchema = z.object({
  slug: z.string().trim().min(4).max(32),
  conversionKey: z.string().trim().min(8).max(128),
  orderId: z.string().trim().min(1).max(120),
  orderValuePaise: NonNegativeIntPaise
});

export const MarketplaceQuerySchema = z.object({
  q: z.string().trim().optional(),
  niche: z.string().trim().optional(),
  compensationType: z.enum(COMPENSATION_TYPES).optional(),
  deadlineBefore: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const ApplicantFilterQuerySchema = z.object({
  niche: z.string().trim().optional(),
  followerTier: z.enum(FOLLOWER_TIERS).optional(),
  minEngagement: z.coerce.number().min(0).max(100).optional(),
  minReliability: z.coerce.number().min(0).max(100).optional(),
  status: z.enum(COLLABORATION_STATUSES).optional(),
  sort: z.enum(["newest", "reliability", "followers"]).optional()
});

export const ListCollaborationsQuerySchema = z.object({
  status: z.enum(COLLABORATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const RejectCollaborationSchema = z.object({
  reason: z.string().trim().min(2).max(500).optional()
});
