import mongoose, { Schema, type Document, type Types } from "mongoose";
import { NOTIFICATION_TYPES, type NotificationType } from "@verve/shared";

export interface NotificationDocument extends Document {
  userId: Types.ObjectId;
  orgId?: Types.ObjectId | null;
  type: NotificationType;
  title: string;
  body: string;
  actionLabel: string;
  link: string;
  readAt: Date | null;
  createdAt: Date;
}

const NotificationSchema = new Schema<NotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    orgId: { type: Schema.Types.ObjectId, ref: "Organization", default: null },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    actionLabel: { type: String, default: "View" },
    link: { type: String, required: true, trim: true },
    readAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, readAt: 1 });

export const NotificationModel =
  (mongoose.models.Notification as mongoose.Model<NotificationDocument>) ||
  mongoose.model<NotificationDocument>("Notification", NotificationSchema);
