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
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#F9ECEC] border border-[#881A20]/30 font-jetbrains text-[11px] font-bold text-[#881A20]">
            <Bell className="w-3.5 h-3.5" />
            <span>[LIVE_ALERTS] · {unreadCount} UNREAD</span>
          </div>

          <h2 className="font-bricolage font-extrabold text-3xl sm:text-4xl text-[#1C1715] tracking-tight">
            Notification Feed
          </h2>

          <p className="text-xs sm:text-sm font-sans text-[#453E3B] max-w-xl leading-relaxed">
            Real-time brand timeline markers, daily compliance poll updates, and escrow payout unlock alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="retro-btn bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#0F2217] flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4 text-emerald-400" />
              <span>Mark all read</span>
            </button>
          )}

          <Link
            href="/creator/dashboard"
            className="retro-btn bg-[#FFFDF9] text-[#1C1715] font-spaceGrotesk font-bold text-xs px-4 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#FAF6EE] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-xl shadow-retro-sm font-jetbrains text-xs w-fit">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              filter === tab.key
                ? "bg-[#EAA023] text-[#1C1715] border border-[#1C1715]"
                : "text-[#766E6A] hover:text-[#1C1715]"
            }`}
          >
            [{tab.label}]
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-4">
        {visibleNotifications.length === 0 ? (
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-12 text-center shadow-retro space-y-3">
            <Sparkles className="w-8 h-8 text-[#EAA023] mx-auto" />
            <h3 className="font-bricolage font-bold text-xl text-[#1C1715]">No notifications here</h3>
            <p className="font-jetbrains text-xs text-[#766E6A]">
              You&apos;re all caught up for this filter.
            </p>
          </div>
        ) : (
          visibleNotifications.map((item) => (
            <div
              key={item.id}
              className={`p-5 rounded-retro-xl border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                item.read
                  ? "bg-[#FFFDF9]/80 border-[#1C1715]/25"
                  : "bg-[#FFFDF9] border-[#1C1715] shadow-retro"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-jetbrains text-[11px]">
                  {!item.read && (
                    <span className="w-2 h-2 rounded-full bg-[#881A20]" aria-label="Unread" />
                  )}
                  <span
                    className={`font-bold px-2 py-0.5 rounded-full border ${
                      item.type === "revision"
                        ? "bg-rose-50 text-[#881A20] border-rose-300"
                        : item.type === "verify"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                        : item.type === "payout"
                        ? "bg-[#FFF4DD] text-[#B8780E] border-[#EAA023]"
                        : "bg-[#E8F1EC] text-[#173020] border-[#173020]/30"
                    }`}
                  >
                    [{item.type.toUpperCase()}]
                  </span>
                  <span className="text-[#766E6A]">{item.time}</span>
                </div>

                <h3 className="font-bricolage font-bold text-lg text-[#1C1715]">{item.title}</h3>
                <p className="font-sans text-xs sm:text-sm text-[#453E3B] leading-relaxed">
                  {item.detail}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="px-3 py-2 rounded-xl border-2 border-[#1C1715]/25 bg-[#FAF6EE] hover:border-[#1C1715] font-jetbrains text-[11px] font-bold text-[#453E3B] transition-colors"
                  >
                    Mark read
                  </button>
                )}

                <Link
                  href={item.href}
                  onClick={() => markAsRead(item.id)}
                  className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] flex items-center gap-1.5"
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
