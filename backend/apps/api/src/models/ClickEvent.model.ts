import mongoose, { Schema, type Document, type Types } from "mongoose";

export const CLICK_EVENT_TTL_SECONDS = 90 * 24 * 60 * 60; // 7,776,000s (90 days)

export interface ClickEventDocument extends Document {
  collaborationId: Types.ObjectId;
  campaignId: Types.ObjectId;
  slug: string;
  ts: Date;
  deviceType: string;
  os: string;
  browser: string;
  referrer: string;
  visitorHash: string;
  isUnique: boolean;
  isBot: boolean;
}

const ClickEventSchema = new Schema<ClickEventDocument>(
  {
    collaborationId: { type: Schema.Types.ObjectId, ref: "Collaboration", required: true },
    campaignId: { type: Schema.Types.ObjectId, ref: "Campaign", required: true },
    slug: { type: String, required: true, trim: true },
    ts: { type: Date, required: true, default: Date.now },
    deviceType: { type: String, default: "unknown" },
    os: { type: String, default: "unknown" },
    browser: { type: String, default: "unknown" },
    referrer: { type: String, default: "" },
    visitorHash: { type: String, required: true },
    isUnique: { type: Boolean, required: true, default: false },
    isBot: { type: Boolean, required: true, default: false }
  },
  { versionKey: false }
);

ClickEventSchema.index({ ts: 1 }, { expireAfterSeconds: CLICK_EVENT_TTL_SECONDS });
ClickEventSchema.index({ collaborationId: 1, ts: -1 });
ClickEventSchema.index({ campaignId: 1, ts: -1 });

export const ClickEventModel =
  (mongoose.models.ClickEvent as mongoose.Model<ClickEventDocument>) ||
  mongoose.model<ClickEventDocument>("ClickEvent", ClickEventSchema);
