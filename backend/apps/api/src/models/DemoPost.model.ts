import mongoose, { Schema, type Document } from "mongoose";

export interface DemoPostDocument extends Document {
  postId: string;
  title: string;
  caption: string;
  privacyStatus: "public" | "private";
  deleted: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const DemoPostSchema = new Schema<DemoPostDocument>(
  {
    postId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    caption: { type: String, required: true },
    privacyStatus: { type: String, enum: ["public", "private"], default: "public" },
    deleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const DemoPostModel =
  (mongoose.models.DemoPost as mongoose.Model<DemoPostDocument>) ||
  mongoose.model<DemoPostDocument>("DemoPost", DemoPostSchema);
