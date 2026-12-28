import mongoose, { Schema, type Document, type Types } from "mongoose";
import { ORG_ROLES, type OrgRole } from "@verve/shared";

export interface InviteDocument extends Document {
  orgId: Types.ObjectId;
  email: string;
  role: OrgRole;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  invitedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InviteSchema = new Schema<InviteDocument>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ORG_ROLES, required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  {
    timestamps: true
  }
);

InviteSchema.index({ orgId: 1, email: 1 });

export const InviteModel =
  (mongoose.models.Invite as mongoose.Model<InviteDocument>) ||
  mongoose.model<InviteDocument>("Invite", InviteSchema);
