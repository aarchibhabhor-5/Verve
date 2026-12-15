"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";

export default function CreatorLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("aarchi@creators.in");
  const [password, setPassword] = useState("creator-demo-pass");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    router.push("/creator/dashboard");
  };

  return (
    <div className="bg-[#881A20] text-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6">
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#EAA023] border-2 border-[#1C1715] text-[11px] font-jetbrains font-bold text-[#1C1715]">
          <Sparkles className="w-3.5 h-3.5 text-[#1C1715]" />
          <span>[CREATOR_AUTH] · CREATOR STUDIO</span>
        </div>

        <h1 className="font-bricolage font-extrabold text-3xl sm:text-4xl tracking-tight text-[#FAF6EE] leading-tight">
          Creator Studio Login
        </h1>

        <p className="text-xs font-sans text-[#FAF6EE]/85 leading-relaxed">
          Sign in to track pre-funded escrow deals, fix revision markers, and withdraw verified payouts.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="creator-login-email"
            className="block font-jetbrains text-[11px] font-bold uppercase text-[#FAF6EE]"
          >
            Creator Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="creator-login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@creators.in"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-jetbrains text-[11px]">
            <label
              htmlFor="creator-login-password"
              className="font-bold uppercase text-[#FAF6EE]"
            >
              Password
            </label>
            <span className="text-[#FAF6EE]/75">Demo pre-filled</span>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="creator-login-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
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
          className="retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] bg-[#EAA023] text-[#1C1715] shadow-retro font-spaceGrotesk font-bold text-xs uppercase hover:bg-[#D48F19] flex items-center justify-center gap-2 transition-all"
        >
          <span>{submitting ? "Entering Studio..." : "Login to Creator Dashboard"}</span>
          <ArrowRight className="w-4 h-4 text-[#881A20]" />
        </button>
      </form>

      <div className="pt-3 border-t border-[#FAF6EE]/20 flex items-center justify-between text-[11px] font-jetbrains text-[#FAF6EE]/75">
        <span>Frontend preview · No backend needed</span>
        <Link href="/creator/dashboard" className="font-bold text-[#EAA023] hover:underline">
          Direct Dashboard →
        </Link>
      </div>
    </div>
  );
}
