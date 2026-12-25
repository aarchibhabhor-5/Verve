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
    <div className="relative min-h-screen creator-clay-bg text-[#322C2A] font-sans selection:bg-[#DEC392] selection:text-[#322C2A] flex flex-col md:flex-row overflow-x-clip">
      {/* Soft ambient sculpted clay background spheres */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="hidden md:block absolute -top-12 right-12 w-56 h-56 rounded-full bg-gradient-to-br from-[#DFC7C1]/55 to-[#CBA8A0]/25 blur-[1px] shadow-[inset_0_12px_28px_rgba(255,255,255,0.75)]" />
        <div className="hidden md:block absolute bottom-10 right-1/3 w-40 h-40 rounded-full bg-gradient-to-br from-[#CBDAD2]/60 to-[#A7C0B3]/25 shadow-[inset_0_10px_24px_rgba(255,255,255,0.75)]" />
      </div>

      {/* ========================================================
          CREATOR SIDEBAR (Sculpted Toy Clay Shell)
          ======================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 md:inset-y-4 md:left-4 z-50 w-64 clay-card md:rounded-[32px] rounded-none rounded-r-[32px] text-[#322C2A] flex flex-col justify-between transition-transform duration-200 md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Creator Brand Mark */}
          <div className="p-6 flex items-center justify-between border-b border-[#E4DFD6]">
            <div>
              <Link href="/" className="flex items-center gap-2">
                <span className="font-syne font-black text-2xl tracking-tight text-[#322C2A]">
                  VERVE<span className="text-[#BA685F]">✦</span>
                </span>
                <span className="clay-pill bg-[#EFE1C4] text-[#6B542D] px-2.5 py-0.5 text-[10px] font-jetbrains font-bold">
                  CREATOR
                </span>
              </Link>
              <div className="flex items-center gap-1.5 mt-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#6E8F7E] shadow-[inset_0_1px_2px_rgba(255,255,255,0.8)] animate-pulse" />
                <span className="text-[11px] font-jetbrains text-[#756D67]">
                  @aarchicreates · <span className="text-[#A8544C] font-bold">TIER 1</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden clay-btn clay-btn-white p-2 text-[#322C2A]"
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
                  className={`flex items-center justify-between px-4 py-3 rounded-[18px] font-spaceGrotesk text-xs font-bold transition-all ${
                    isActive
                      ? "clay-btn-sunny text-[#322C2A]"
                      : "text-[#4D4463] hover:bg-[#F3EEFB] hover:text-[#322C2A]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                        isActive
                          ? "bg-white/60 text-[#322C2A] shadow-[inset_0_2px_4px_rgba(255,255,255,0.8)]"
                          : "bg-[#EFEAF8] text-[#6E6289]"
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
            <div className="flex items-center gap-1.5 text-[#5C4726] font-jetbrains font-bold mb-1">
              <Zap className="w-3.5 h-3.5 fill-[#5C4726] text-[#5C4726]" />
              <span>GUARANTEED PAYOUT</span>
            </div>
            <p className="text-[11px] text-[#4C3812] font-sans leading-relaxed">
              Funds are 100% pre-locked in escrow before you begin. No unpaid invoices, ever.
            </p>
          </div>
        </div>

        {/* Creator Profile Footer */}
        <div className="p-4 border-t border-[#E4DFD6]">
          <div className="p-3 clay-well rounded-[20px] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full clay-btn-coral flex items-center justify-center font-syne font-bold text-xs text-white shrink-0">
                AB
              </div>
              <div>
                <p className="text-xs font-bold font-spaceGrotesk text-[#322C2A]">Aarchi Bhabhor</p>
                <p className="text-[10px] text-[#5D7E6D] font-jetbrains font-bold">
                  ACTIVE CREATOR
                </p>
              </div>
            </div>
            <Link
              href="/creator/login"
              title="Log out to Creator Login"
              aria-label="Log out to Creator Login"
              className="clay-btn clay-btn-white p-2 text-[#756D67] hover:text-[#A8544C]"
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
          className="fixed inset-0 z-40 bg-[#322C2A]/35 backdrop-blur-sm md:hidden"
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
              className="md:hidden clay-btn clay-btn-white p-2.5 text-[#322C2A]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-jetbrains uppercase text-[#7C746E]">
                  Creator Studio
                </span>
                <span className="text-[11px] font-jetbrains text-[#B2A8C9]">/</span>
                <span className="text-[11px] font-jetbrains font-bold text-[#A8544C] uppercase truncate">
                  {headerMeta.crumb}
                </span>
              </div>
              <h1 className="font-bricolage font-extrabold text-xl sm:text-2xl lg:text-[26px] text-[#322C2A] leading-tight tracking-tight truncate">
                {headerMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="hidden lg:inline-flex items-center gap-2 px-3.5 py-2 rounded-full clay-pill bg-[#E5ECE8] text-[#446656] font-jetbrains text-[11px] font-bold whitespace-nowrap">
              <span className="text-[#5D7E6D]">✦</span>
              <span>RELIABILITY · 98/100</span>
            </div>

            <Link
              href="/creator/notifications"
              aria-label="Open notifications feed"
              title="Notifications"
              className={`relative clay-btn p-2.5 transition-all ${
                pathname === "/creator/notifications" ? "clay-btn-sunny" : "clay-btn-white"
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 clay-btn-coral text-white text-[10px] font-jetbrains font-bold min-w-[19px] h-[19px] px-1 rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/creator/marketplace"
              className="clay-btn clay-btn-coral font-spaceGrotesk font-bold text-xs px-4 py-2.5 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#EFE1C4]" />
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
