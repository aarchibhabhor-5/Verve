"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight, Building2, Sparkles, Lock, Mail } from "lucide-react";
import { markBrandLoginIntroPending } from "@/lib/brandSession";

type AccountRole = "brand" | "creator";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>("brand");
  const [email, setEmail] = useState("arun@skincare.co");
  const [password, setPassword] = useState("••••••••••••");
  const [submitting, setSubmitting] = useState(false);

  const handleRoleSwitch = (nextRole: AccountRole) => {
    setRole(nextRole);
    setEmail(nextRole === "brand" ? "arun@skincare.co" : "pooja@creators.in");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    if (role === "brand") {
      markBrandLoginIntroPending();
      router.push("/brand/opening");
    } else {
      router.push("/creator/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <span className="font-bebas text-3xl tracking-tight text-[#5E1015] leading-none">
            VERVE.
          </span>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F8ECEE] border border-[#1C1715] px-2 py-0.5 rounded-full text-[#5E1015]">
            ESCROW PROTOCOL
          </span>
        </Link>

        <Link
          href="/"
          className="text-xs font-mono font-bold text-[#453E3B] hover:text-[#5E1015] transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      {/* Main Login Card */}
      <main className="max-w-md w-full mx-auto my-8">
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E8F1EC] border border-[#173020]/30 text-[11px] font-mono font-bold text-[#173020]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>[WORKSPACE_ACCESS] · VERIFIED SESSION</span>
            </div>
            <h1 className="font-instrument text-4xl sm:text-5xl tracking-tight text-[#1C1715]">
              Sign in to Verve
            </h1>
            <p className="text-xs font-sans text-[#453E3B] leading-relaxed">
              Enter your Brand or Creator workspace. Logging into the Brand Portal plays the
              one-time welcome reveal once per sign-in.
            </p>
          </div>

          {/* Account Type Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl font-mono text-xs">
            <button
              type="button"
              onClick={() => handleRoleSwitch("brand")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-bold transition-all ${
                role === "brand"
                  ? "bg-[#5E1015] text-[#FAF6EE] shadow-retro-sm"
                  : "text-[#453E3B] hover:text-[#1C1715]"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Brand Portal</span>
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch("creator")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-bold transition-all ${
                role === "creator"
                  ? "bg-[#173020] text-[#FAF6EE] shadow-retro-sm"
                  : "text-[#453E3B] hover:text-[#1C1715]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Creator Portal</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] shadow-retro font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all ${
                role === "brand"
                  ? "bg-[#5E1015] text-[#FAF6EE] hover:bg-[#490C10]"
                  : "bg-[#173020] text-[#FAF6EE] hover:bg-[#0F2217]"
              }`}
            >
              <span>
                {submitting
                  ? "Entering Workspace..."
                  : role === "brand"
                  ? "Log In to Brand Portal"
                  : "Log In to Creator Portal"}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-[#1C1715]/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#766E6A]">
            <Link
              href={role === "brand" ? "/brand/login" : "/creator/login"}
              className="font-bold text-[#173020] hover:underline"
            >
              Portal Sign In / Sign Up
            </Link>
            <Link
              href={role === "brand" ? "/brand/dashboard" : "/creator/dashboard"}
              className="font-bold text-[#5E1015] hover:underline"
            >
              Skip to Dashboard →
            </Link>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] font-mono text-[#766E6A]">
        Verve Protocol · Automated Escrow &amp; Creator Compliance
      </footer>
    </div>
  );
}
