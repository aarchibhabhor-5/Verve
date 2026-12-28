import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface ConversionEventDocument extends Document {
  collaborationId: Types.ObjectId;
  orderId: string;
  orderValue: number;
  ts: Date;
}

const ConversionEventSchema = new Schema<ConversionEventDocument>(
  {
    collaborationId: { type: Schema.Types.ObjectId, ref: "Collaboration", required: true },
    orderId: { type: String, required: true, trim: true },
    orderValue: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "orderValue must be integer paise"
      }
    },
    ts: { type: Date, required: true, default: Date.now }
  },
  { versionKey: false }
);

ConversionEventSchema.index({ collaborationId: 1, orderId: 1 }, { unique: true });

export const ConversionEventModel =
  (mongoose.models.ConversionEvent as mongoose.Model<ConversionEventDocument>) ||
  mongoose.model<ConversionEventDocument>("ConversionEvent", ConversionEventSchema);
