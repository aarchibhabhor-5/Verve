import { AppError } from "../../middleware/errorHandler";
import { NotificationModel, type NotificationDocument } from "../../models";
import { assertObjectId } from "../../utils/http";

export function serializeNotification(doc: NotificationDocument) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    body: doc.body,
    actionLabel: doc.actionLabel || "View",
    link: doc.link,
    readAt: doc.readAt,
    isRead: doc.readAt !== null,
    createdAt: doc.createdAt
  };
}

/** Fetches the latest 20 notifications and unread badge count for Brand Bell or Creator Frosted Dropdown. */
export async function listUserNotifications(userIdRaw: string, limit = 20) {
  const userId = assertObjectId(userIdRaw, "userId");
  const boundedLimit = Math.min(50, Math.max(1, limit));

  const [docs, unreadCount] = await Promise.all([
    NotificationModel.find({ userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(boundedLimit),
    NotificationModel.countDocuments({ userId, readAt: null })
  ]);

  return {
    items: docs.map(serializeNotification),
    unreadCount
  };
}

export async function markNotificationRead(params: {
  notificationIdRaw: string;
  userIdRaw: string;
}) {
  const notifId = assertObjectId(params.notificationIdRaw, "notificationId");
  const userId = assertObjectId(params.userIdRaw, "userId");

  const updated = await NotificationModel.findOneAndUpdate(
    { _id: notifId, userId },
    { $set: { readAt: new Date() } },
    { new: true }
  );

  if (!updated) {
    throw new AppError(404, "NOTIFICATION_NOT_FOUND", "Notification not found");
  }

  const unreadCount = await NotificationModel.countDocuments({ userId, readAt: null });
  return {
    notification: serializeNotification(updated),
    unreadCount
  };
}

export async function markAllNotificationsRead(userIdRaw: string) {
  const userId = assertObjectId(userIdRaw, "userId");
  const result = await NotificationModel.updateMany(
    { userId, readAt: null },
    { $set: { readAt: new Date() } }
  );

  return {
    updatedCount: result.modifiedCount,
    unreadCount: 0
  };
}
