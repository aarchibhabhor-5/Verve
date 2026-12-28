import mongoose, { Schema, type Document, type Types } from "mongoose";
import {
  CAMPAIGN_STATUSES,
  COMPENSATION_TYPES,
  DELIVERABLE_TYPES,
  type CampaignStatus,
  type CompensationType,
  type DeliverableType
} from "@verve/shared";

export interface CampaignDeliverableSubdoc {
  type: DeliverableType;
  count: number;
  durationNote?: string;
}

export interface CampaignDocument extends Document {
  orgId: Types.ObjectId;
  code: string;
  title: string;
  briefMarkdown: string;
  productCategory: string;
  targetAudience: string;
  niches: string[];
  coverImage: string;
  coverKey?: string;
  deliverables: CampaignDeliverableSubdoc[];
  requiredTags: {
    mentions: string[];
    hashtags: string[];
  };
  compensationType: CompensationType;
  payoutPerCreator: number;
  cpcRate: number;
  maxBonusPerCreator: number;
  barterDescription?: string;
  targetUrl: string;
  liveDurationDays: number;
  draftTurnaroundDays: number;
  applicationDeadline: Date;
  slots: number;
  slotsFilled: number;
  applicantCount: number;
  budgetTotal: number;
  budgetCommitted: number;
  conversionKey: string;
  status: CampaignStatus;
  createdAt: Date;
  updatedAt: Date;
}

const DeliverableSchema = new Schema<CampaignDeliverableSubdoc>(
  {
    type: { type: String, enum: DELIVERABLE_TYPES, required: true },
    count: { type: Number, required: true, min: 1 },
    durationNote: { type: String, trim: true }
  },
  { _id: false }
);

const integerValidator = {
  validator: Number.isInteger,
  message: "{PATH} must be stored as integer paise"
};

const CampaignSchema = new Schema<CampaignDocument>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    briefMarkdown: { type: String, required: true },
    productCategory: { type: String, required: true, trim: true },
    targetAudience: { type: String, required: true, trim: true },
    niches: { type: [String], default: [] },
    coverImage: { type: String, default: "/images/campaigns/skincare-cover.jpg" },
    coverKey: { type: String, trim: true },
    deliverables: { type: [DeliverableSchema], required: true },
    requiredTags: {
      mentions: { type: [String], default: [] },
      hashtags: { type: [String], default: ["#ad"] }
    },
    compensationType: { type: String, enum: COMPENSATION_TYPES, required: true },
    payoutPerCreator: {
      type: Number,
      required: true,
      min: 0,
      validate: integerValidator
    },
    cpcRate: { type: Number, min: 0, default: 0, validate: integerValidator },
    maxBonusPerCreator: { type: Number, min: 0, default: 0, validate: integerValidator },
    barterDescription: { type: String, trim: true },
    targetUrl: { type: String, required: true, trim: true },
    liveDurationDays: { type: Number, required: true, min: 1, max: 30, default: 3 },
    draftTurnaroundDays: { type: Number, required: true, min: 1, max: 30, default: 7 },
    applicationDeadline: { type: Date, required: true },
    slots: { type: Number, required: true, min: 1 },
    slotsFilled: { type: Number, min: 0, default: 0 },
    applicantCount: { type: Number, min: 0, default: 0 },
    budgetTotal: { type: Number, required: true, min: 0, validate: integerValidator },
    budgetCommitted: { type: Number, min: 0, default: 0, validate: integerValidator },
    conversionKey: { type: String, required: true },
    status: { type: String, enum: CAMPAIGN_STATUSES, default: "DRAFT" }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

CampaignSchema.index({ orgId: 1, status: 1 });
CampaignSchema.index({ status: 1, applicationDeadline: 1 });

export const CampaignModel =
  (mongoose.models.Campaign as mongoose.Model<CampaignDocument>) ||
  mongoose.model<CampaignDocument>("Campaign", CampaignSchema);
