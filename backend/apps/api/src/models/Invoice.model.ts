import mongoose, { Schema, type Document, type Types } from "mongoose";
import { INVOICE_STATUSES, type InvoiceStatus } from "@verve/shared";

export interface InvoiceAuditEntrySubdoc {
  at: Date;
  event: string;
  detail: string;
}

export interface InvoiceDocument extends Document {
  collaborationId: Types.ObjectId;
  orgId: Types.ObjectId;
  creatorId: Types.ObjectId;
  number: string;
  baseAmount: number;
  clickBonusAmount: number;
  totalAmount: number;
  tdsRate: number;
  tdsAmount: number;
  netAmount: number;
  status: InvoiceStatus;
  pdfKey?: string;
  auditLog: InvoiceAuditEntrySubdoc[];
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const integerPaiseValidator = {
  validator: Number.isInteger,
  message: "{PATH} must be integer paise"
};

const InvoiceAuditSchema = new Schema<InvoiceAuditEntrySubdoc>(
  {
    at: { type: Date, default: Date.now },
    event: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const InvoiceSchema = new Schema<InvoiceDocument>(
  {
    collaborationId: {
      type: Schema.Types.ObjectId,
      ref: "Collaboration",
      required: true,
      unique: true
    },
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    number: { type: String, required: true, unique: true, uppercase: true, trim: true },
    baseAmount: { type: Number, required: true, min: 0, validate: integerPaiseValidator },
    clickBonusAmount: { type: Number, min: 0, default: 0, validate: integerPaiseValidator },
    totalAmount: { type: Number, required: true, min: 0, validate: integerPaiseValidator },
    tdsRate: { type: Number, required: true, min: 0, max: 1, default: 0.1 },
    tdsAmount: { type: Number, required: true, min: 0, validate: integerPaiseValidator },
    netAmount: { type: Number, required: true, min: 0, validate: integerPaiseValidator },
    status: { type: String, enum: INVOICE_STATUSES, default: "LOCKED" },
    pdfKey: { type: String, trim: true },
    auditLog: { type: [InvoiceAuditSchema], default: [] },
    paidAt: { type: Date, default: null }
  },
  {
    timestamps: true
  }
);

InvoiceSchema.index({ orgId: 1, status: 1 });
InvoiceSchema.index({ creatorId: 1, status: 1 });

export const InvoiceModel =
  (mongoose.models.Invoice as mongoose.Model<InvoiceDocument>) ||
  mongoose.model<InvoiceDocument>("Invoice", InvoiceSchema);
