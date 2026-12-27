"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, ArrowLeft, ArrowRight, CheckCheck, Sparkles } from "lucide-react";
import { CreatorNotificationItem } from "@/lib/creatorMockData";
import { useCreatorNotifications } from "@/lib/creatorNotificationsContext";

type NotificationFilter = "ALL" | "UNREAD" | CreatorNotificationItem["type"];

const FILTER_TABS: Array<{ key: NotificationFilter; label: string }> = [
  { key: "ALL", label: "ALL" },
  { key: "UNREAD", label: "UNREAD" },
  { key: "revision", label: "REVISIONS" },
  { key: "verify", label: "VERIFY" },
  { key: "payout", label: "PAYOUT" },
  { key: "accepted", label: "ACCEPTED" }
];

export default function CreatorNotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllRead } = useCreatorNotifications();
  const [filter, setFilter] = useState<NotificationFilter>("ALL");

  const visibleNotifications = notifications.filter((item) => {
    if (filter === "ALL") return true;
    if (filter === "UNREAD") return !item.read;
    return item.type === filter;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner Card */}
      <div className="clay-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full clay-pill bg-[#FFE3E5] font-jetbrains text-[11px] font-bold text-[#C73844]">
            <Bell className="w-3.5 h-3.5" />
            <span>LIVE ALERTS · {unreadCount} UNREAD</span>
          </div>

          <h2 className="font-bricolage font-extrabold text-3xl sm:text-4xl text-[#2B233D] tracking-tight">
            Notification Feed
          </h2>

          <p className="text-xs sm:text-sm font-sans text-[#5D5470] max-w-xl leading-relaxed">
            Real-time brand timeline markers, daily compliance poll updates, and escrow payout unlock alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="clay-btn clay-btn-mint font-spaceGrotesk font-bold text-xs px-4 py-2.5 flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4 text-[#E3FAF2]" />
              <span>Mark all read</span>
            </button>
          )}

          <Link
            href="/creator/dashboard"
            className="clay-btn clay-btn-white font-spaceGrotesk font-bold text-xs px-4 py-2.5 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 clay-well rounded-full font-jetbrains text-xs w-fit">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full font-bold transition-all ${filter === tab.key
              ? "clay-btn-sunny text-[#2C2139]"
              : "text-[#6D6384] hover:text-[#2B233D]"
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-4">
        {visibleNotifications.length === 0 ? (
          <div className="clay-card p-12 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-[#FFB536] mx-auto" />
            <h3 className="font-bricolage font-bold text-xl text-[#2B233D]">No notifications here</h3>
            <p className="font-jetbrains text-xs text-[#6D6384]">
              You&apos;re all caught up for this filter.
            </p>
          </div>
        ) : (
          visibleNotifications.map((item) => (
            <div
              key={item.id}
              className={`p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${item.read ? "clay-well" : "clay-card"
                }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                  {!item.read && (
                    <span
                      className="w-2.5 h-2.5 rounded-full clay-btn-coral"
                      aria-label="Unread"
                    />
                  )}
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full clay-pill ${item.type === "revision"
                      ? "bg-[#FFE3E5] text-[#C73844]"
                      : item.type === "verify"
                        ? "bg-[#DCF8EE] text-[#177E5C]"
                        : item.type === "payout"
                          ? "bg-[#FFE8A3] text-[#804E00]"
                          : "bg-[#E6E0FF] text-[#5B3FC4]"
                      }`}
                  >
                    {item.type.toUpperCase()}
                  </span>
                  <span className="text-[#6D6384]">{item.time}</span>
                </div>

                <h3 className="font-bricolage font-bold text-lg text-[#2B233D]">{item.title}</h3>
                <p className="font-sans text-xs sm:text-sm text-[#5D5470] leading-relaxed">
                  {item.detail}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="clay-btn clay-btn-white px-3.5 py-2 font-jetbrains text-[11px] font-bold text-[#4D4463]"
                  >
                    Mark read
                  </button>
                )}

                <Link
                  href={item.href}
                  onClick={() => markAsRead(item.id)}
                  className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-4 py-2.5 flex items-center gap-1.5"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
