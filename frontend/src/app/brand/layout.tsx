"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Wallet,
  Users,
  Bell,
  ShieldCheck,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Video,
  Clock,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Menu,
  X
} from "lucide-react";

interface NotificationItem {
  id: string;
  type: "breach" | "verify" | "draft" | "settle";
  title: string;
  detail: string;
  time: string;
  read: boolean;
  link: string;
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const navItems = [
    { label: "Dashboard", href: "/brand/dashboard", icon: LayoutDashboard },
    { label: "Campaigns", href: "/brand/campaigns", icon: FolderKanban },
    { label: "Wallet & Escrow", href: "/brand/wallet", icon: Wallet },
    { label: "Team & Invites", href: "/brand/settings/team", icon: Users },
  ];

  const getHeaderMeta = (path: string | null) => {
    if (!path || path === "/brand/dashboard") {
      return { title: "Autonomous Escrow Dashboard", crumb: "Command Center" };
    }
    if (path === "/brand/campaigns/new") {
      return { title: "Campaign Builder & Escrow", crumb: "New Campaign" };
    }
    if (path.startsWith("/brand/campaigns/")) {
      return { title: "Campaign Command Center", crumb: "Campaign Detail" };
    }
    if (path.startsWith("/brand/campaigns")) {
      return { title: "Campaign Portfolio", crumb: "Campaigns" };
    }
    if (path.includes("/review")) {
      return { title: "Frame-Accurate Review Studio", crumb: "Video Review" };
    }
    if (path.startsWith("/brand/wallet")) {
      return { title: "Escrow Vault & Invoices", crumb: "Wallet & Invoices" };
    }
    if (path.startsWith("/brand/settings/team")) {
      return { title: "Organization & Access", crumb: "Team & Invites" };
    }
    return { title: "Autonomous Escrow Dashboard", crumb: "Workspace" };
  };

  const headerMeta = getHeaderMeta(pathname);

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
                  SkinCare Co · <span className="text-[#173020] font-bold">[VERIFIED]</span>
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
                <a
                  key={item.href}
                  href={item.href}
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
                </a>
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
          <div className="p-3 bg-[#FFFDF9] rounded-xl border-2 border-[#1C1715] flex items-center justify-between shadow-retro-sm hover:border-[#EAA023] hover:shadow-retro-mustard transition-all cursor-pointer">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#5E1015] text-[#FAF6EE] flex items-center justify-center font-bold text-xs border border-[#1C1715]">
                SC
              </div>
              <div>
                <p className="text-xs font-bold font-mono text-[#1C1715]">Arun Mehta</p>
                <p className="text-[10px] text-[#5E1015] font-mono font-bold">[BRAND_ADMIN]</p>
              </div>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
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
                        <div
                          key={item.id}
                          className={`p-3.5 transition-colors ${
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
                        </div>
                      ))}
                    </div>

                    <div className="p-2.5 bg-[#FAF6EE] border-t-2 border-[#1C1715] text-center">
                      <a
                        href="/brand/dashboard"
                        className="text-xs font-mono font-bold text-[#5E1015] hover:underline transition-colors"
                      >
                        View All Verification Logs →
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* New Campaign CTA (Cabernet Wine Accent) */}
              <a
                href="/brand/campaigns/new"
                className="retro-btn inline-flex items-center gap-1.5 bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs uppercase px-3.5 sm:px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#490C10] transition-all"
              >
                <Plus className="w-4 h-4 text-[#FAF6EE]" />
                <span className="hidden sm:inline">New Campaign</span>
              </a>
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
