"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { markBrandLoginIntroPending } from "@/lib/brandSession";

export default function BrandLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("arun@skincare.co");
  const [password, setPassword] = useState("verve-demo-pass");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    markBrandLoginIntroPending();
    router.push("/brand/opening");
  };

  return (
    <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6">
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#F8ECEE] border border-[#5E1015]/30 text-[11px] font-mono font-bold text-[#5E1015]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>[BRAND_AUTH] · ORGANIZATION PORTAL</span>
        </div>

        <h1 className="font-instrument text-4xl sm:text-5xl tracking-tight text-[#1C1715] leading-tight">
          Brand Workspace Login
        </h1>

        <p className="text-xs font-sans text-[#453E3B] leading-relaxed">
          Sign in to manage escrow reserves, active creator campaigns, and 24/7 compliance audits.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="brand-login-email"
            className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
          >
            Work Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="brand-login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <label
              htmlFor="brand-login-password"
              className="font-bold uppercase text-[#453E3B]"
            >
              Password
            </label>
            <span className="text-[#766E6A]">Demo pre-filled</span>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="brand-login-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="p-1 text-[#766E6A] hover:text-[#1C1715] absolute right-2.5 top-1/2 -translate-y-1/2"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] shadow-retro font-mono font-bold text-xs uppercase hover:bg-[#490C10] flex items-center justify-center gap-2 transition-all"
        >
          <span>{submitting ? "Signing In..." : "Login to Brand Dashboard"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="pt-3 border-t border-[#1C1715]/15 flex items-center justify-between text-[11px] font-mono text-[#766E6A]">
        <span>Frontend preview · No backend needed</span>
        <Link href="/brand/dashboard" className="font-bold text-[#173020] hover:underline">
          Direct Dashboard →
        </Link>
      </div>
    </div>
  );
}
