"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiGet, apiPost } from "./apiClient";
import { subscribeRealtime } from "./socketClient";
import {
  INITIAL_CREATOR_NOTIFICATIONS,
  CreatorNotificationItem
} from "./creatorMockData";

interface BackendNotificationRow {
  id: string;
  type: "revision" | "verify" | "payout" | "accepted" | "breach" | "draft" | "settle";
  title: string;
  body: string;
  actionLabel?: string;
  link: string;
  readAt: string | null;
  isRead?: boolean;
  createdAt: string;
}

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function mapBackendType(
  rawType: BackendNotificationRow["type"]
): CreatorNotificationItem["type"] {
  if (rawType === "revision" || rawType === "verify" || rawType === "payout" || rawType === "accepted") {
    return rawType;
  }
  if (rawType === "settle") return "payout";
  return "verify";
}

function toNotificationItem(row: BackendNotificationRow): CreatorNotificationItem {
  return {
    id: row.id,
    type: mapBackendType(row.type),
    title: row.title,
    detail: row.body,
    time: formatRelativeTime(row.createdAt),
    read: Boolean(row.readAt ?? row.isRead),
    actionLabel: row.actionLabel || "View",
    href: row.link || "/creator/collaborations"
  };
}

interface CreatorNotificationsContextValue {
  notifications: CreatorNotificationItem[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  addNotification: (item: CreatorNotificationItem) => void;
  refreshNotifications: () => Promise<void>;
}

const CreatorNotificationsContext = createContext<CreatorNotificationsContextValue | null>(null);

export function CreatorNotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<CreatorNotificationItem[]>(
    INITIAL_CREATOR_NOTIFICATIONS
  );

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await apiGet<{ items: BackendNotificationRow[]; unreadCount: number }>(
        "/api/v1/notifications"
      );
      if (Array.isArray(data.items)) {
        setNotifications(data.items.map(toNotificationItem));
      }
    } catch {
      // Retain graceful fallback notifications when previewing without auth session
    }
  }, []);

  useEffect(() => {
    void refreshNotifications();

    const unsubscribe = subscribeRealtime((eventName, payload) => {
      if (eventName === "notification.created") {
        const incomingId = typeof payload.id === "string" ? payload.id : `rt-${Date.now()}`;
        const rawType = (typeof payload.type === "string"
          ? payload.type
          : "verify") as BackendNotificationRow["type"];
        const newItem: CreatorNotificationItem = {
          id: incomingId,
          type: mapBackendType(rawType),
          title: typeof payload.title === "string" ? payload.title : "New Update",
          detail: typeof payload.body === "string" ? payload.body : "Campaign activity updated.",
          time: "Just now",
          read: false,
          actionLabel:
            typeof payload.actionLabel === "string" ? payload.actionLabel : "Open Studio",
          href: typeof payload.link === "string" ? payload.link : "/creator/collaborations"
        };
        setNotifications((prev) =>
          prev.some((n) => n.id === incomingId) ? prev : [newItem, ...prev]
        );
      } else if (
        eventName === "collaboration.updated" ||
        eventName === "verification.checked" ||
        eventName === "breach.detected"
      ) {
        void refreshNotifications();
      }
    });

    return unsubscribe;
  }, [refreshNotifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (/^[a-f0-9]{24}$/i.test(id)) {
      void apiPost(`/api/v1/notifications/${encodeURIComponent(id)}/read`).catch(() => undefined);
    }
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void apiPost("/api/v1/notifications/read-all").catch(() => undefined);
  };

  const addNotification = (item: CreatorNotificationItem) => {
    setNotifications((prev) => [item, ...prev.filter((existing) => existing.id !== item.id)]);
  };

  return (
    <CreatorNotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        markAsRead,
        markAllRead,
        addNotification,
        refreshNotifications
      }}
    >
      {children}
    </CreatorNotificationsContext.Provider>
  );
}

export function useCreatorNotifications(): CreatorNotificationsContextValue {
  const ctx = useContext(CreatorNotificationsContext);
  if (!ctx) {
    throw new Error("useCreatorNotifications must be used inside CreatorNotificationsProvider");
  }
  return ctx;
}
