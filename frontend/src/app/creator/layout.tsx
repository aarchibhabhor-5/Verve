"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CREATOR_PORTAL_PAGES, getCreatorHeaderMeta } from "./creator_pages";
import {
  CreatorNotificationsProvider,
  useCreatorNotifications
} from "@/lib/creatorNotificationsContext";
import {
  LayoutDashboard,
  Sparkles,
  ShoppingBag,
  Banknote,
  UserCheck,
  Bell,
  Menu,
  X,
  Zap,
  ChevronRight,
  LogOut
} from "lucide-react";

function CreatorWorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { unreadCount } = useCreatorNotifications();

  if (pathname === "/creator/login") {
    return <>{children}</>;
  }

  const navIcons: Record<string, typeof LayoutDashboard> = {
    dashboard: LayoutDashboard,
    marketplace: ShoppingBag,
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
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] font-sans selection:bg-[#EAA023] selection:text-[#1C1715] flex flex-col md:flex-row">
      {/* ========================================================
          CREATOR SIDEBAR (Quirky, Gen-Z, Tactile Retro)
          ======================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#FFFDF9] text-[#1C1715] flex flex-col justify-between border-r-2 border-[#1C1715] shadow-[6px_0px_0px_#1C1715] transition-transform duration-200 md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Creator Brand Mark */}
          <div className="p-6 border-b-2 border-[#1C1715] flex items-center justify-between bg-[#FFFDF9]">
            <div>
              <Link href="/" className="flex items-center gap-2">
                <span className="font-syne font-black text-2xl tracking-tight text-[#1C1715]">
                  VERVE<span className="text-[#EAA023]">✦</span>
                </span>
                <span className="bg-[#FFF4DD] border-2 border-[#EAA023] rounded-md px-1.5 py-0.5 text-[10px] font-jetbrains font-bold text-[#B8780E]">
                  [CREATOR]
                </span>
              </Link>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-jetbrains text-[#766E6A]">
                  @aarchicreates · <span className="text-[#881A20] font-bold">[TIER 1]</span>
                </span>
              </div>
            </div>

            <button
              type="button"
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
              const isActive =
                pathname === item.href ||
                (item.href !== "/creator/dashboard" && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border-2 font-spaceGrotesk text-xs font-bold transition-all ${
                    isActive
                      ? "bg-[#EAA023] text-[#1C1715] border-[#1C1715] shadow-retro-sm"
                      : "bg-[#FFFDF9] text-[#1C1715] border-transparent hover:border-[#1C1715]/30 hover:bg-[#FAF6EE]"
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

          {/* Quirky Escrow Guarantee Sticker */}
          <div className="mx-4 p-3.5 rounded-xl bg-[#FFF4DD] border-2 border-[#1C1715] shadow-retro-sm text-xs">
            <div className="flex items-center gap-1.5 text-[#B8780E] font-jetbrains font-bold mb-1">
              <Zap className="w-3.5 h-3.5 fill-[#EAA023] text-[#B8780E]" />
              <span>[GUARANTEED_PAYOUT]</span>
            </div>
            <p className="text-[11px] text-[#453E3B] font-sans leading-relaxed">
              Funds are 100% pre-locked in escrow before you begin. No unpaid invoices, ever.
            </p>
          </div>
        </div>

        {/* Creator Profile Footer */}
        <div className="p-4 border-t-2 border-[#1C1715] bg-[#FFFDF9]">
          <div className="p-3 bg-[#FAF6EE] rounded-xl border-2 border-[#1C1715] flex items-center justify-between shadow-retro-sm">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#EAA023] text-[#1C1715] flex items-center justify-center font-syne font-bold text-xs border-2 border-[#1C1715]">
                AS
              </div>
              <div>
                <p className="text-xs font-bold font-spaceGrotesk text-[#1C1715]">Aarchi Sharma</p>
                <p className="text-[10px] text-[#881A20] font-jetbrains font-bold">
                  [ACTIVE_CREATOR]
                </p>
              </div>
            </div>
            <Link
              href="/creator/login"
              title="Log out to Creator Login"
              aria-label="Log out to Creator Login"
              className="p-1.5 rounded-lg border border-[#1C1715]/20 hover:border-[#881A20] hover:bg-[#F9ECEC] text-[#766E6A] hover:text-[#881A20] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile Menu Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#1C1715]/60 backdrop-blur-sm md:hidden"
        />
      )}

      {/* ========================================================
          CREATOR MAIN CONTENT
          ======================================================== */}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur-md border-b-2 border-[#1C1715] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg border-2 border-[#1C1715] bg-[#FFFDF9] shadow-retro-sm"
            >
              <Menu className="w-5 h-5 text-[#1C1715]" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-jetbrains uppercase text-[#766E6A]">
                  Creator Studio
                </span>
                <span className="text-xs font-jetbrains text-[#766E6A]">/</span>
                <span className="text-xs font-jetbrains font-bold text-[#881A20] uppercase">
                  {headerMeta.crumb}
                </span>
              </div>
              <h1 className="font-syne font-black text-xl sm:text-2xl lg:text-[26px] text-[#1C1715] leading-none whitespace-nowrap">
                {headerMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FFF4DD] border-2 border-[#1C1715] shadow-retro-sm text-[#1C1715] font-jetbrains text-[11px] font-bold whitespace-nowrap">
              <span className="text-[#EAA023]">✦</span>
              <span>[RELIABILITY: 98/100]</span>
            </div>

            <Link
              href="/creator/notifications"
              aria-label="Open notifications feed"
              title="Notifications"
              className={`relative p-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm transition-all ${
                pathname === "/creator/notifications"
                  ? "bg-[#EAA023] text-[#1C1715]"
                  : "bg-[#FFFDF9] text-[#1C1715] hover:bg-[#FFF4DD]"
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-[#881A20] text-[#FAF6EE] text-[10px] font-jetbrains font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border border-[#1C1715]">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/creator/marketplace"
              className="retro-btn bg-[#881A20] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-3.5 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] transition-all flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#EAA023]" />
              <span>Browse Deals</span>
            </Link>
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
