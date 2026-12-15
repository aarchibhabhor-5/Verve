"use client";

import React, { createContext, useContext, useState } from "react";
import {
  INITIAL_CREATOR_NOTIFICATIONS,
  CreatorNotificationItem
} from "./creatorMockData";

interface CreatorNotificationsContextValue {
  notifications: CreatorNotificationItem[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  addNotification: (item: CreatorNotificationItem) => void;
}

const CreatorNotificationsContext = createContext<CreatorNotificationsContextValue | null>(null);

export function CreatorNotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<CreatorNotificationItem[]>(
    INITIAL_CREATOR_NOTIFICATIONS
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const addNotification = (item: CreatorNotificationItem) => {
    setNotifications((prev) => [item, ...prev]);
  };

  return (
    <CreatorNotificationsContext.Provider
      value={{ notifications, unreadCount, markAsRead, markAllRead, addNotification }}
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
