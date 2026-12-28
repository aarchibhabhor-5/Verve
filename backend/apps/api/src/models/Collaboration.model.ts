import mongoose, { Schema, type Document, type Types } from "mongoose";
import {
  BREACH_RESOLUTIONS,
  COLLABORATION_STATUSES,
  DRAFT_DECISIONS,
  DRAFT_PROCESSING_STATUSES,
  LIVE_PLATFORMS,
  PRODUCT_SHIPPING_PREFERENCES,
  RATE_PREFERENCES,
  VERIFICATION_OUTCOMES,
  type BreachResolution,
  type CollaborationStatus,
  type DraftDecision,
  type DraftProcessingStatus,
  type LivePlatform,
  type ProductShippingPreference,
  type RatePreference,
  type VerificationOutcome
} from "@verve/shared";

export interface DraftCommentSubdoc {
  _id: Types.ObjectId;
  timestampSec: number;
  authorId: Types.ObjectId;
  authorName: string;
  authorRole: string;
  text: string;
  resolved: boolean;
  createdAt: Date;
}

export interface DraftVersionSubdoc {
  version: number;
  rawKey: string;
  previewUrl?: string;
  thumbUrl?: string;
  durationSec?: number;
  fps?: number;
  processingStatus: DraftProcessingStatus;
  uploadedAt: Date;
  decision: DraftDecision;
  decidedAt?: Date | null;
  decidedBy?: Types.ObjectId | null;
  comments: DraftCommentSubdoc[];
}

export interface VerificationLogSubdoc {
  checkedAt: Date;
  dayNumber: number;
  outcome: VerificationOutcome;
  captionMatched: boolean;
  httpStatus: number;
  detail: string;
}

export interface AuditTrailEntrySubdoc {
  at: Date;
  fromStatus: CollaborationStatus | null;
  toStatus: CollaborationStatus;
  actorId?: Types.ObjectId | null;
  detail: string;
}

export interface CollaborationDocument extends Document {
  campaignId: Types.ObjectId;
  creatorId: Types.ObjectId;
  orgId: Types.ObjectId;
  pitch: string;
  selectedPlatform: string;
  contentFormat: string;
  proposedTurnaroundDays: number;
  publishWindow: string;
  featuredClipId?: string;
  shippingPreference: ProductShippingPreference;
  ratePreference: RatePreference;
  counterQuotePaise?: number;
  usageRightsAccepted: boolean;
  complianceConfirmed: boolean;
  status: CollaborationStatus;
  acceptedAt: Date | null;
  draftDueAt: Date | null;
  escrowLocked: number;
  drafts: DraftVersionSubdoc[];
  trackingSlug?: string;
  verifiedClicks: number;
  conversions: number;
  livePostUrl?: string;
  livePlatform?: LivePlatform;
  monitoringStartedAt: Date | null;
  contractedDays: number;
  daysVerified: number;
  nextCheckAt: Date | null;
  verificationLogs: VerificationLogSubdoc[];
  breach: {
    reason: string | null;
    at: Date | null;
    resolution: BreachResolution | null;
  };
  auditTrail: AuditTrailEntrySubdoc[];
  draftReminderSentAt: Date | null;
  lastBrandNudgeAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const DraftCommentSchema = new Schema<DraftCommentSubdoc>(
  {
    timestampSec: { type: Number, required: true, min: 0 },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true },
    resolved: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const DraftVersionSchema = new Schema<DraftVersionSubdoc>(
  {
    version: { type: Number, required: true, min: 1 },
    rawKey: { type: String, required: true },
    previewUrl: { type: String },
    thumbUrl: { type: String },
    durationSec: { type: Number, min: 0 },
    fps: { type: Number, min: 1 },
    processingStatus: {
      type: String,
      enum: DRAFT_PROCESSING_STATUSES,
      default: "PENDING"
    },
    uploadedAt: { type: Date, default: Date.now },
    decision: { type: String, enum: DRAFT_DECISIONS, default: "PENDING" },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    comments: { type: [DraftCommentSchema], default: [] }
  },
  { _id: false }
);

const VerificationLogSchema = new Schema<VerificationLogSubdoc>(
  {
    checkedAt: { type: Date, default: Date.now },
    dayNumber: { type: Number, required: true, min: 0 },
    outcome: { type: String, enum: VERIFICATION_OUTCOMES, required: true },
    captionMatched: { type: Boolean, required: true },
    httpStatus: { type: Number, required: true },
    detail: { type: String, required: true }
  },
  { _id: false }
);

const AuditTrailSchema = new Schema<AuditTrailEntrySubdoc>(
  {
    at: { type: Date, default: Date.now },
    fromStatus: { type: String, enum: [...COLLABORATION_STATUSES, null], default: null },
    toStatus: { type: String, enum: COLLABORATION_STATUSES, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    detail: { type: String, required: true }
  },
  { _id: false }
);

const CollaborationSchema = new Schema<CollaborationDocument>(
  {
    campaignId: { type: Schema.Types.ObjectId, ref: "Campaign", required: true },
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    pitch: { type: String, required: true, trim: true },
    selectedPlatform: { type: String, required: true, trim: true },
    contentFormat: { type: String, required: true, trim: true },
    proposedTurnaroundDays: { type: Number, required: true, min: 1, max: 30 },
    publishWindow: { type: String, required: true, trim: true },
    featuredClipId: { type: String, trim: true },
    shippingPreference: {
      type: String,
      enum: PRODUCT_SHIPPING_PREFERENCES,
      default: "NEED_PRODUCT"
    },
    ratePreference: { type: String, enum: RATE_PREFERENCES, default: "ACCEPT_OFFER" },
    counterQuotePaise: {
      type: Number,
      min: 0,
      validate: {
        validator: (v: number | undefined) => v === undefined || Number.isInteger(v),
        message: "counterQuotePaise must be integer paise"
      }
    },
    usageRightsAccepted: { type: Boolean, default: true },
    complianceConfirmed: { type: Boolean, required: true, default: true },
    status: { type: String, enum: COLLABORATION_STATUSES, default: "APPLIED" },
    acceptedAt: { type: Date, default: null },
    draftDueAt: { type: Date, default: null },
    escrowLocked: {
      type: Number,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "escrowLocked must be integer paise"
      }
    },
    drafts: { type: [DraftVersionSchema], default: [] },
    trackingSlug: { type: String, trim: true },
    verifiedClicks: { type: Number, min: 0, default: 0 },
    conversions: { type: Number, min: 0, default: 0 },
    livePostUrl: { type: String, trim: true },
    livePlatform: { type: String, enum: LIVE_PLATFORMS },
    monitoringStartedAt: { type: Date, default: null },
    contractedDays: { type: Number, min: 1, max: 30, default: 3 },
    daysVerified: { type: Number, min: 0, default: 0 },
    nextCheckAt: { type: Date, default: null },
    verificationLogs: { type: [VerificationLogSchema], default: [] },
    breach: {
      reason: { type: String, default: null },
      at: { type: Date, default: null },
      resolution: { type: String, enum: [...BREACH_RESOLUTIONS, null], default: null }
    },
    auditTrail: { type: [AuditTrailSchema], default: [] },
    draftReminderSentAt: { type: Date, default: null },
    lastBrandNudgeAt: { type: Date, default: null }
  },
  {
    timestamps: true
  }
);

CollaborationSchema.index({ campaignId: 1, creatorId: 1 }, { unique: true });
CollaborationSchema.index(
  { trackingSlug: 1 },
  { unique: true, partialFilterExpression: { trackingSlug: { $type: "string" } } }
);
CollaborationSchema.index({ orgId: 1, status: 1 });
CollaborationSchema.index({ creatorId: 1, status: 1 });
CollaborationSchema.index({ nextCheckAt: 1 });

export const CollaborationModel =
  (mongoose.models.Collaboration as mongoose.Model<CollaborationDocument>) ||
  mongoose.model<CollaborationDocument>("Collaboration", CollaborationSchema);
