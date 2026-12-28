import mongoose, { Schema, type Document, type Types } from "mongoose";
import {
  ACCOUNT_TYPES,
  PAYOUT_METHODS,
  SOCIAL_PLATFORMS,
  type AccountType,
  type PayoutMethod,
  type SocialPlatform
} from "@verve/shared";

export interface CreatorHandleSubdoc {
  platform: SocialPlatform;
  handle: string;
  url?: string;
  followers: number;
  engagementRate: number;
  verified: boolean;
}

export interface CreatorPortfolioSubdoc {
  title: string;
  platform: SocialPlatform;
  views?: string;
  ctrLabel?: string;
  videoUrl?: string;
  thumbUrl?: string;
}

export interface CreatorPayoutDetailsSubdoc {
  method: PayoutMethod;
  upiId?: string;
  accountHolder?: string;
  accountLast4?: string;
  ifsc?: string;
  panMasked?: string;
}

export interface CreatorProfileSubdoc {
  displayName: string;
  tagline: string;
  bio: string;
  niches: string[];
  handles: CreatorHandleSubdoc[];
  audience: {
    topCities: string[];
    ageSplit: string[];
    genderSplit: string[];
  };
  portfolio: CreatorPortfolioSubdoc[];
  reliabilityScore: number;
  stats: {
    completed: number;
    breached: number;
    onTimeDrafts: number;
    totalDrafts: number;
  };
  payoutDetails: CreatorPayoutDetailsSubdoc;
}

export interface UserDocument extends Document {
  email: string;
  passwordHash: string;
  name: string;
  accountType: AccountType;
  currentOrgId: Types.ObjectId | null;
  onboardingComplete: boolean;
  creatorProfile?: CreatorProfileSubdoc;
  createdAt: Date;
  updatedAt: Date;
}

/** Masks sensitive UPI VPA identifiers before returning user payloads over API. */
export function maskUpiId(upiId?: string): string | undefined {
  if (!upiId) return undefined;
  const trimmed = upiId.trim();
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 0) return "***";
  const prefix = trimmed.slice(0, atIdx);
  const suffix = trimmed.slice(atIdx);
  const visible = prefix.slice(0, Math.min(3, prefix.length));
  return `${visible}***${suffix}`;
}

/** Masks creator payout details cleanly so API responses never expose raw bank/UPI secrets. */
export function maskPayoutDetails(
  details?: CreatorPayoutDetailsSubdoc | null
): CreatorPayoutDetailsSubdoc | undefined {
  if (!details) return undefined;
  return {
    method: details.method,
    ...(details.upiId ? { upiId: maskUpiId(details.upiId) } : {}),
    ...(details.accountHolder ? { accountHolder: details.accountHolder } : {}),
    ...(details.accountLast4 ? { accountLast4: details.accountLast4.slice(-4) } : {}),
    ...(details.ifsc ? { ifsc: details.ifsc } : {}),
    ...(details.panMasked ? { panMasked: details.panMasked } : {})
  };
}

const CreatorHandleSchema = new Schema<CreatorHandleSubdoc>(
  {
    platform: { type: String, enum: SOCIAL_PLATFORMS, required: true },
    handle: { type: String, required: true, trim: true },
    url: { type: String, trim: true },
    followers: { type: Number, required: true, min: 0, default: 0 },
    engagementRate: { type: Number, required: true, min: 0, max: 100, default: 0 },
    verified: { type: Boolean, default: false }
  },
  { _id: false }
);

const CreatorPortfolioSchema = new Schema<CreatorPortfolioSubdoc>(
  {
    title: { type: String, required: true, trim: true },
    platform: { type: String, enum: SOCIAL_PLATFORMS, required: true },
    views: { type: String, default: "Pending Metrics" },
    ctrLabel: { type: String, default: "Tracked" },
    videoUrl: { type: String },
    thumbUrl: { type: String }
  },
  { _id: true }
);

const CreatorProfileSchema = new Schema<CreatorProfileSubdoc>(
  {
    displayName: { type: String, required: true, trim: true },
    tagline: { type: String, default: "", trim: true },
    bio: { type: String, default: "", trim: true },
    niches: { type: [String], default: [] },
    handles: { type: [CreatorHandleSchema], default: [] },
    audience: {
      topCities: { type: [String], default: [] },
      ageSplit: { type: [String], default: [] },
      genderSplit: { type: [String], default: [] }
    },
    portfolio: { type: [CreatorPortfolioSchema], default: [] },
    reliabilityScore: { type: Number, min: 0, max: 100, default: 95 },
    stats: {
      completed: { type: Number, min: 0, default: 0 },
      breached: { type: Number, min: 0, default: 0 },
      onTimeDrafts: { type: Number, min: 0, default: 0 },
      totalDrafts: { type: Number, min: 0, default: 0 }
    },
    payoutDetails: {
      method: { type: String, enum: PAYOUT_METHODS, default: "UPI" },
      upiId: { type: String, trim: true },
      accountHolder: { type: String, trim: true },
      accountLast4: { type: String, trim: true },
      ifsc: { type: String, trim: true, uppercase: true },
      panMasked: { type: String, trim: true, uppercase: true }
    }
  },
  { _id: false }
);

const UserSchema = new Schema<UserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    accountType: { type: String, enum: ACCOUNT_TYPES, required: true },
    currentOrgId: { type: Schema.Types.ObjectId, ref: "Organization", default: null },
    onboardingComplete: { type: Boolean, default: false },
    creatorProfile: { type: CreatorProfileSchema, required: false }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.__v;
        const cp = ret.creatorProfile as CreatorProfileSubdoc | undefined;
        if (cp?.payoutDetails) {
          cp.payoutDetails = maskPayoutDetails(cp.payoutDetails) ?? cp.payoutDetails;
        }
        return ret;
      }
    }
  }
);

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>("User", UserSchema);
