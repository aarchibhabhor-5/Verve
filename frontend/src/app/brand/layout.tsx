"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiGet, apiPost, type AuthSessionPayload } from "@/lib/apiClient";
import { disconnectRealtimeSocket, subscribeRealtime } from "@/lib/socketClient";
import {
  resetInMemoryBrandIntroGuard,
  clearBrandLoginIntroPending
} from "@/lib/brandSession";
import { BRAND_PORTAL_PAGES, getBrandHeaderMeta } from "./brand_pages";
import {
  LayoutDashboard,
  FolderKanban,
  Wallet,
  Users,
  Bell,
  ShieldCheck,
  ChevronRight,
  Menu,
  X,
  LogOut
} from "lucide-react";

interface NotificationItem {
  id: string;
  type: "breach" | "verify" | "draft" | "settle" | "payout" | "revision" | "accepted";
  title: string;
  detail: string;
  time: string;
  read: boolean;
  link: string;
}

function formatAgo(iso?: string): string {
  if (!iso) return "Just now";
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return "Just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n-1",
    type: "breach",
    title: "ESCROW FROZEN · Video Deleted",
    detail: "Post for Tranca Hoodie returned 404 on Day 2. BullMQ paused release.",
    time: "2m ago",
    read: false,
    link: "/brand/wallet"
  },
  {
    id: "n-2",
    type: "draft",
    title: "Draft v2 Uploaded",
    detail: "Aarchi uploaded revisions with fixed disclaimer at @00:26.",
    time: "14m ago",
    read: false,
    link: "/brand/collaborations/collab-2/review"
  },
  {
    id: "n-3",
    type: "verify",
    title: "Day 02 Audit Passed ✓",
    detail: "Glow Hydration YouTube Short public & tags intact. Day 2/3 verified.",
    time: "1h ago",
    read: true,
    link: "/brand/campaigns/cmp-2026-001"
  },
  {
    id: "n-4",
    type: "settle",
    title: "Escrow Unlocked · ₹60,000",
    detail: "HyperVolt campaign 3-day verification complete. TDS 10% deducted.",
    time: "3h ago",
    read: true,
    link: "/brand/wallet"
  }
];

export default function BrandLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [sessionOrgName, setSessionOrgName] = useState("SkinCare Co");
  const [sessionUserName, setSessionUserName] = useState("Arun Mehta");
  const [sessionRoleLabel, setSessionRoleLabel] = useState("[BRAND_ADMIN]");

  const loadNotifications = useCallback(async () => {
    try {
      const feed = await apiGet<{
        items: Array<{
          id: string;
          type: NotificationItem["type"];
          title: string;
          body: string;
          link: string;
          readAt: string | null;
          createdAt: string;
        }>;
      }>("/api/v1/notifications");
      if (Array.isArray(feed.items)) {
        setNotifications(
          feed.items.map((item) => ({
            id: item.id,
            type: item.type,
            title: item.title,
            detail: item.body,
            time: formatAgo(item.createdAt),
            read: item.readAt !== null,
            link: item.link || "/brand/dashboard"
          }))
        );
      }
    } catch {
      // Unauthenticated preview keeps demo notifications
    }
  }, []);

  useEffect(() => {
    if (pathname === "/brand/login" || pathname === "/brand/opening") return;

    void apiGet<AuthSessionPayload>("/api/v1/auth/me")
      .then((me) => {
        if (me.organization?.name) setSessionOrgName(me.organization.name);
        if (me.user?.name) setSessionUserName(me.user.name);
        if (me.orgRole) setSessionRoleLabel(`[${me.orgRole}]`);
      })
      .catch(() => undefined);

    void loadNotifications();

    const unsub = subscribeRealtime((eventName, payload) => {
      if (eventName === "notification.created") {
        const id = typeof payload.id === "string" ? payload.id : `rt-${Date.now()}`;
        setNotifications((prev) => {
          if (prev.some((n) => n.id === id)) return prev;
          return [
            {
              id,
              type: (typeof payload.type === "string"
                ? payload.type
                : "verify") as NotificationItem["type"],
              title: typeof payload.title === "string" ? payload.title : "Live Update",
              detail: typeof payload.body === "string" ? payload.body : "",
              time: "Just now",
              read: false,
              link: typeof payload.link === "string" ? payload.link : "/brand/dashboard"
            },
            ...prev
          ];
        });
      } else if (
        eventName === "breach.detected" ||
        eventName === "draft.processed" ||
        eventName === "collaboration.updated"
      ) {
        void loadNotifications();
      }
    });

    return unsub;
  }, [pathname, loadNotifications]);

  if (pathname === "/brand/login" || pathname === "/brand/opening") {
    return <>{children}</>;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void apiPost("/api/v1/notifications/read-all").catch(() => undefined);
  };

  const handleMarkItemRead = (item: NotificationItem) => {
    setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    if (/^[a-f0-9]{24}$/i.test(item.id)) {
      void apiPost(`/api/v1/notifications/${encodeURIComponent(item.id)}/read`).catch(() => undefined);
    }
    setNotificationsOpen(false);
    router.push(item.link);
  };

  const handleLogout = async () => {
    resetInMemoryBrandIntroGuard();
    clearBrandLoginIntroPending();
    disconnectRealtimeSocket();
    await apiPost("/api/v1/auth/logout").catch(() => undefined);
    router.push("/brand/login");
  };

  const navIcons: Record<string, typeof LayoutDashboard> = {
    dashboard: LayoutDashboard,
    campaigns: FolderKanban,
    wallet: Wallet,
    team_settings: Users,
  };

  const navItems = BRAND_PORTAL_PAGES.filter((page) => page.showInSidebar).map((page) => ({
    label: page.label,
    href: page.href,
    icon: navIcons[page.key] || LayoutDashboard,
  }));

  const headerMeta = getBrandHeaderMeta(pathname);

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] font-sans selection:bg-[#5E1015] selection:text-[#FAF6EE] flex flex-col md:flex-row">
      {/* ========================================================
          SIDEBAR (Editorial Lookbook / Clean)
          Crinkled Washi Paper Texture Background + Cabernet Wine Accents
          ======================================================== */}
      <aside
        style={{
          backgroundImage: "url('/textures/washi-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat"
        }}
        className={`fixed inset-y-0 left-0 z-50 w-64 text-[#1C1715] flex flex-col justify-between border-r-2 border-[#1C1715] shadow-[6px_0px_0px_#1C1715] transition-transform duration-200 md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Logo & Org Badge */}
        <div>
          <div className="p-6 border-b-2 border-[#1C1715] flex items-center justify-between bg-white/20 backdrop-blur-[2px]">
            <div>
              <a href="/" className="flex items-center gap-2">
                <span className="font-bebas text-3xl tracking-wide text-[#5E1015]">
                  VERVE.
                </span>
                <span className="bg-[#F8ECEE] border border-[#5E1015]/30 rounded-md px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#5E1015]">
                  [BRAND]
                </span>
              </a>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[11px] font-mono text-[#766E6A]">
                  {sessionOrgName} · <span className="text-[#173020] font-bold">[VERIFIED]</span>
                </span>
              </div>
            </div>

            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 rounded-lg border-2 border-[#1C1715] bg-[#FAF6EE] text-[#1C1715]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/brand/dashboard" && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border-2 font-mono text-xs font-bold transition-all ${
                    isActive
                      ? "bg-[#5E1015] text-[#FAF6EE] border-[#1C1715] shadow-retro-sm"
                      : "bg-transparent text-[#1C1715] border-transparent hover:border-[#1C1715] hover:bg-[#FFFDF9] hover:shadow-retro-sm"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5" />}
                </Link>
              );
            })}
          </nav>

          {/* Quick Escrow Guarantee Pill (Verve Deep Forest Green with Mustard Hover) */}
          <div className="mx-4 p-3.5 rounded-xl bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all cursor-pointer text-xs font-mono">
            <div className="flex items-center gap-2 text-emerald-300 font-bold mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>[SECURED] ESCROW (100%)</span>
            </div>
            <p className="text-[11px] text-[#FAF6EE]/80 leading-relaxed font-sans">
              All campaigns funded in advance. Automated 3-day verification active.
            </p>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t-2 border-[#1C1715] bg-white/20 backdrop-blur-[2px]">
          <div className="p-3 bg-[#FFFDF9] rounded-xl border-2 border-[#1C1715] flex items-center justify-between shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#5E1015] text-[#FAF6EE] flex items-center justify-center font-bold text-xs border border-[#1C1715]">
                {sessionOrgName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-bold font-mono text-[#1C1715]">{sessionUserName}</p>
                <p className="text-[10px] text-[#5E1015] font-mono font-bold">{sessionRoleLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out to Brand Login"
              aria-label="Log out to Brand Login"
              className="p-1.5 rounded-lg border border-[#1C1715]/20 hover:border-[#5E1015] hover:bg-[#F8ECEE] text-[#766E6A] hover:text-[#5E1015] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#1C1715]/60 backdrop-blur-sm md:hidden"
        />
      )}

      {/* ========================================================
          MAIN CONTENT AREA
          ======================================================== */}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur-md border-b-2 border-[#1C1715] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm"
            >
              <Menu className="w-5 h-5 text-[#1C1715]" />
            </button>

            <h1 className="font-instrument italic text-3xl sm:text-4xl text-[#1C1715] leading-none tracking-tight">
              {headerMeta.title}
            </h1>
          </div>

          {/* Right Header: Breadcrumb above card & buttons */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            {/* Breadcrumb Right-Aligned */}
            <div className="flex items-center gap-2 text-right">
              <span className="text-xs font-mono uppercase text-[#766E6A]">Brand Workspace</span>
              <span className="text-xs font-mono text-[#766E6A]">/</span>
              <span className="text-xs font-mono font-bold text-[#1C1715] uppercase">
                {headerMeta.crumb}
              </span>
            </div>

            {/* Card and Buttons */}
            <div className="flex items-center gap-3">
              {/* BullMQ Watchdog Status (Verve Forest Green Badge) */}
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E8F1EC] border-2 border-[#1C1715] shadow-retro-sm text-[#173020] font-mono text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>[AUDIT_ACTIVE] 24/7 Monitoring</span>
              </div>

              {/* Notification Bell Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="relative p-2 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm hover:bg-[#FAF6EE] transition-all"
                  aria-label="View notifications"
                >
                  <Bell className="w-4 h-4 text-[#1C1715]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-[#5E1015] text-[#FAF6EE] text-[10px] font-mono font-bold w-4 h-4 rounded-full flex items-center justify-center border border-[#1C1715]">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {/* Dropdown Popup */}
                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-lg shadow-retro-lg z-50 overflow-hidden">
                    <div className="p-3.5 bg-[#5E1015] text-[#FAF6EE] flex items-center justify-between border-b-2 border-[#1C1715]">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-[#FAF6EE]" />
                        <span className="font-mono text-xs font-bold uppercase tracking-wider">
                          [LIVE_FEED] Compliance Alerts
                        </span>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllRead}
                          className="text-[11px] font-mono text-[#FAF6EE]/80 hover:underline hover:text-white"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#1C1715]/10">
                      {notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleMarkItemRead(item)}
                          className={`w-full text-left p-3.5 transition-colors hover:bg-[#FAF6EE] ${
                            item.read ? "bg-[#FFFDF9]" : "bg-[#FAF6EE]/80"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-xs font-mono font-bold ${
                              item.type === "breach"
                                ? "text-rose-700"
                                : item.type === "verify"
                                  ? "text-emerald-700"
                                  : item.type === "draft"
                                    ? "text-amber-700"
                                    : "text-[#5E1015]"
                            }`}>
                              {item.title}
                            </p>
                            <span className="text-[10px] font-mono text-[#766E6A]">
                              {item.time}
                            </span>
                          </div>
                          <p className="text-xs text-[#453E3B] font-sans mt-1 leading-snug">
                            {item.detail}
                          </p>
                        </button>
                      ))}
                    </div>

                    <div className="p-2.5 bg-[#FAF6EE] border-t-2 border-[#1C1715] text-center">
                      <Link
                        href="/brand/dashboard"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-xs font-mono font-bold text-[#5E1015] hover:underline transition-colors"
                      >
                        View All Verification Logs →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 sm:p-8 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
