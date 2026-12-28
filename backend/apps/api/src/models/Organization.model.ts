import mongoose, { Schema, type Document, type Types } from "mongoose";
import { ORG_ROLES, PLAN_TIERS, type OrgRole, type PlanTier } from "@verve/shared";

export interface OrgMemberSubdoc {
  userId: Types.ObjectId;
  role: OrgRole;
  joinedAt: Date;
}

export interface OrganizationDocument extends Document {
  name: string;
  slug: string;
  planTier: PlanTier;
  productCategory?: string;
  verified: boolean;
  walletBalance: number;
  lockedBalance: number;
  members: OrgMemberSubdoc[];
  createdAt: Date;
  updatedAt: Date;
}

const OrgMemberSchema = new Schema<OrgMemberSubdoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ORG_ROLES, required: true },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const OrganizationSchema = new Schema<OrganizationDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    planTier: { type: String, enum: PLAN_TIERS, default: "FREE" },
    productCategory: { type: String, trim: true },
    verified: { type: Boolean, default: true },
    walletBalance: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "walletBalance must be integer paise"
      }
    },
    lockedBalance: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "lockedBalance must be integer paise"
      }
    },
    members: { type: [OrgMemberSchema], default: [] }
  },
  {
    timestamps: true
  }
);

OrganizationSchema.index({ "members.userId": 1 });

export const OrganizationModel =
  (mongoose.models.Organization as mongoose.Model<OrganizationDocument>) ||
  mongoose.model<OrganizationDocument>("Organization", OrganizationSchema);
