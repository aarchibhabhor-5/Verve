"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiGet, apiPost, type AuthSessionPayload } from "@/lib/apiClient";
import { disconnectRealtimeSocket } from "@/lib/socketClient";
import { CREATOR_PORTAL_PAGES, getCreatorHeaderMeta } from "./creator_pages";
import {
  CreatorNotificationsProvider,
  useCreatorNotifications
} from "@/lib/creatorNotificationsContext";
import {
  LayoutDashboard,
  ShoppingBag,
  Film,
  Banknote,
  UserCheck,
  Bell,
  Menu,
  X,
  Zap,
  ChevronRight,
  LogOut,
  CheckCheck,
  ArrowRight
} from "lucide-react";

function CreatorWorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const { notifications, unreadCount, markAsRead, markAllRead } = useCreatorNotifications();
  const [creatorDisplayName, setCreatorDisplayName] = useState("Aarchi Bhabhor");
  const [creatorHandle, setCreatorHandle] = useState("@aarchicreates");

  useEffect(() => {
    if (pathname === "/creator/login") return;
    void apiGet<AuthSessionPayload>("/api/v1/auth/me")
      .then((me) => {
        const display = me.user?.creatorProfile?.displayName ?? me.user?.name;
        const handle = me.user?.creatorProfile?.handles?.[0]?.handle;
        if (display) setCreatorDisplayName(display);
        if (handle) setCreatorHandle(handle);
      })
      .catch(() => undefined);
  }, [pathname]);

  const handleLogout = async () => {
    disconnectRealtimeSocket();
    await apiPost("/api/v1/auth/logout").catch(() => undefined);
    router.push("/creator/login");
  };

  useEffect(() => {
    setNotificationsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotificationsOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notificationsOpen]);

  if (pathname === "/creator/login") {
    return <>{children}</>;
  }

  const navIcons: Record<string, typeof LayoutDashboard> = {
    dashboard: LayoutDashboard,
    marketplace: ShoppingBag,
    collaboration: Film,
    earnings: Banknote,
    profile: UserCheck
  };

  const navItems = CREATOR_PORTAL_PAGES.filter((p) => p.showInSidebar).map((p) => ({
    label: p.label,
    href: p.href,
    icon: navIcons[p.key] || LayoutDashboard
  }));

  const headerMeta = getCreatorHeaderMeta(pathname);

  return (
    <div className="relative min-h-screen creator-clay-bg text-[#1C1715] font-sans selection:bg-[#EAA023] selection:text-[#1C1715] flex flex-col md:flex-row overflow-x-clip">
      {/* Soft ambient sculpted clay background spheres */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="hidden md:block absolute -top-12 right-12 w-56 h-56 rounded-full bg-gradient-to-br from-[#ECC0C3]/55 to-[#C97075]/25 blur-[1px] shadow-[inset_0_12px_28px_rgba(255,255,255,0.75)]" />
        <div className="hidden md:block absolute bottom-10 right-1/3 w-40 h-40 rounded-full bg-gradient-to-br from-[#C2DDD0]/60 to-[#7DA890]/25 shadow-[inset_0_10px_24px_rgba(255,255,255,0.75)]" />
      </div>

      {/* ========================================================
          CREATOR SIDEBAR (Sculpted Toy Clay Shell)
          ======================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 md:inset-y-4 md:left-4 z-50 w-64 clay-card md:rounded-[32px] rounded-none rounded-r-[32px] text-[#1C1715] flex flex-col justify-between transition-transform duration-200 md:translate-x-0 ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div>
          {/* Creator Brand Mark */}
          <div className="p-6 flex items-center justify-between border-b border-[#E2D8C7]">
            <div>
              <Link href="/" className="flex items-center gap-2">
                <span className="font-syne font-black text-2xl tracking-tight text-[#1C1715]">
                  VERVE<span className="text-[#881A20]">✦</span>
                </span>
                <span className="clay-pill bg-[#FFF4DD] text-[#7A4900] px-2.5 py-0.5 text-[10px] font-jetbrains font-bold">
                  CREATOR
                </span>
              </Link>
              <div className="flex items-center gap-1.5 mt-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] shadow-[inset_0_1px_2px_rgba(255,255,255,0.8)] animate-pulse" />
                <span className="text-[11px] font-jetbrains text-[#766E6A]">
                  {creatorHandle} · <span className="text-[#881A20] font-bold">TIER 1</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden clay-btn clay-btn-white p-2 text-[#1C1715]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/creator/dashboard" && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-4 py-3 rounded-[18px] font-spaceGrotesk text-xs font-bold transition-all ${isActive
                      ? "clay-btn-sunny text-[#1C1715]"
                      : "text-[#1C1715] hover:bg-[#FFFDF9] hover:text-[#1C1715]"
                    }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center ${isActive
                          ? "bg-white/60 text-[#1C1715] shadow-[inset_0_2px_4px_rgba(255,255,255,0.8)]"
                          : "bg-[#EFE8DA] text-[#453E3B]"
                        }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5" />}
                </Link>
              );
            })}
          </nav>

          {/* Toy Clay Escrow Guarantee Puff */}
          <div className="mx-4 p-4 clay-card-sunny text-xs">
            <div className="flex items-center gap-1.5 text-[#7A4900] font-jetbrains font-bold mb-1">
              <Zap className="w-3.5 h-3.5 fill-[#7A4900] text-[#7A4900]" />
              <span>GUARANTEED PAYOUT</span>
            </div>
            <p className="text-[11px] text-[#453E3B] font-sans leading-relaxed">
              Funds are 100% pre-locked in escrow before you begin. No unpaid invoices, ever.
            </p>
          </div>
        </div>

        {/* Creator Profile Footer */}
        <div className="p-4 border-t border-[#E2D8C7]">
          <div className="p-3 clay-well rounded-[20px] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full clay-btn-coral flex items-center justify-center font-syne font-bold text-xs text-white shrink-0">
                {creatorDisplayName
                  .split(" ")
                  .map((p) => p[0] ?? "")
                  .join("")
                  .slice(0, 2)
                  .toUpperCase() || "AB"}
              </div>
              <div>
                <p className="text-xs font-bold font-spaceGrotesk text-[#1C1715]">
                  {creatorDisplayName}
                </p>
                <p className="text-[10px] text-[#173020] font-jetbrains font-bold">
                  ACTIVE CREATOR
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out to Creator Login"
              aria-label="Log out to Creator Login"
              className="clay-btn clay-btn-white p-2 text-[#766E6A] hover:text-[#881A20]"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Menu Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#1C1715]/35 backdrop-blur-sm md:hidden"
        />
      )}

      {/* ========================================================
          CREATOR MAIN CONTENT
          ======================================================== */}
      <div className="relative z-10 flex-1 md:ml-[272px] flex flex-col min-w-0">
        <header className="sticky top-3 z-30 mx-4 sm:mx-8 mt-3 sm:mt-4 clay-card rounded-[26px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden clay-btn clay-btn-white p-2.5 text-[#1C1715]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <h1 className="font-bricolage font-extrabold text-xl sm:text-2xl lg:text-[26px] text-[#1C1715] leading-tight tracking-tight truncate">
                {headerMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div ref={notificationsRef} className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="Toggle notifications list"
                aria-expanded={notificationsOpen}
                title="Notifications"
                className={`relative clay-btn p-2.5 transition-all ${
                  notificationsOpen ? "clay-btn-sunny" : "clay-btn-white"
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 clay-btn-coral text-white text-[10px] font-jetbrains font-bold min-w-[19px] h-[19px] px-1 rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 z-50 rounded-[28px] overflow-hidden bg-[#FAF6EE]/55 backdrop-blur-xl border border-white/60 shadow-[0_22px_48px_-12px_rgba(28,23,21,0.3)]">
                  {unreadCount > 0 && (
                    <div className="px-4 pt-3 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-jetbrains font-bold text-[#881A20] hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    </div>
                  )}

                  <div className="max-h-80 overflow-y-auto p-3 space-y-2.5 bg-transparent">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`clay-card-sm p-3 transition-all space-y-1 ${
                          item.read ? "!bg-[#FAF6EE]/95 opacity-85" : "!bg-[#FFFDF9]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-jetbrains text-[10px]">
                          <div className="flex items-center gap-1.5">
                            {!item.read && (
                              <span
                                className="w-2 h-2 rounded-full clay-btn-coral shrink-0"
                                aria-label="Unread"
                              />
                            )}
                            <span
                              className={`font-bold px-2 py-0.5 rounded-full clay-pill ${
                                item.type === "revision"
                                  ? "bg-[#F9ECEC] text-[#881A20]"
                                  : item.type === "verify"
                                  ? "bg-[#E8F1EC] text-[#173020]"
                                  : item.type === "payout"
                                  ? "bg-[#FFF4DD] text-[#7A4900]"
                                  : "bg-[#E8F1EC] text-[#173020]"
                              }`}
                            >
                              {item.type.toUpperCase()}
                            </span>
                          </div>
                          <span className="text-[#766E6A]">{item.time}</span>
                        </div>

                        <p className="font-bricolage font-bold text-sm text-[#1C1715] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] font-sans text-[#453E3B] truncate">
                          {item.detail}
                        </p>

                        <div className="flex items-center justify-between pt-0.5">
                          {!item.read ? (
                            <button
                              type="button"
                              onClick={() => markAsRead(item.id)}
                              className="text-[10px] font-jetbrains font-bold text-[#766E6A] hover:text-[#1C1715]"
                            >
                              Mark read
                            </button>
                          ) : (
                            <span className="text-[10px] font-jetbrains text-[#766E6A]">
                              Read ✓
                            </span>
                          )}

                          <Link
                            href={item.href}
                            onClick={() => {
                              markAsRead(item.id);
                              setNotificationsOpen(false);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-spaceGrotesk font-bold text-[#881A20] hover:underline"
                          >
                            <span>{item.actionLabel}</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="px-4 py-2.5 bg-[#FAF6EE]/45 backdrop-blur-md border-t border-white/50 flex items-center justify-between text-[11px] font-jetbrains">
                    <span className="text-[#453E3B] font-semibold">
                      {notifications.length} total alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="font-bold text-[#881A20] hover:underline"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <CreatorNotificationsProvider>
      <CreatorWorkspaceShell>{children}</CreatorWorkspaceShell>
    </CreatorNotificationsProvider>
  );
}
