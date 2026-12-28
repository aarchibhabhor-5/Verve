import mongoose, { Schema, type Document, type Types } from "mongoose";
import { WALLET_TX_TYPES, type WalletTxType } from "@verve/shared";

export interface WalletTransactionDocument extends Document {
  orgId: Types.ObjectId;
  type: WalletTxType;
  amount: number;
  balanceAfter: number;
  collaborationId?: Types.ObjectId | null;
  invoiceId?: Types.ObjectId | null;
  description: string;
  reference: string;
  createdAt: Date;
}

const integerValidator = {
  validator: Number.isInteger,
  message: "{PATH} must be integer paise"
};

const WalletTransactionSchema = new Schema<WalletTransactionDocument>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    type: { type: String, enum: WALLET_TX_TYPES, required: true },
    amount: { type: Number, required: true, validate: integerValidator },
    balanceAfter: { type: Number, required: true, min: 0, validate: integerValidator },
    collaborationId: { type: Schema.Types.ObjectId, ref: "Collaboration", default: null },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", default: null },
    description: { type: String, required: true, trim: true },
    reference: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

WalletTransactionSchema.index({ orgId: 1, createdAt: -1 });
WalletTransactionSchema.index({ collaborationId: 1 });

export const WalletTransactionModel =
  (mongoose.models.WalletTransaction as mongoose.Model<WalletTransactionDocument>) ||
  mongoose.model<WalletTransactionDocument>("WalletTransaction", WalletTransactionSchema);
