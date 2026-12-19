"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  User,
  UserPlus
} from "lucide-react";

type AuthMode = "signin" | "signup";

export default function CreatorLoginForm() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("signin");

  // Sign In state
  const [email, setEmail] = useState("aarchi@creators.in");
  const [password, setPassword] = useState("creator-demo-pass");
  const [showPassword, setShowPassword] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState("");
  const [handle, setHandle] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [primaryNiche, setPrimaryNiche] = useState("Skincare");
  const [signupPassword, setSignupPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);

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

      {/* Mode Switcher: Sign In / Login vs Sign Up */}
      <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#6E1318] border-2 border-[#1C1715] rounded-xl font-jetbrains text-xs">
        <button
          type="button"
          onClick={() => setAuthMode("signin")}
          className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signin"
              ? "bg-[#EAA023] text-[#1C1715] shadow-retro-sm"
              : "text-[#FAF6EE]/80 hover:text-[#FAF6EE]"
          }`}
        >
          <span>Sign In / Login</span>
        </button>
        <button
          type="button"
          onClick={() => setAuthMode("signup")}
          className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signup"
              ? "bg-[#EAA023] text-[#1C1715] shadow-retro-sm"
              : "text-[#FAF6EE]/80 hover:text-[#FAF6EE]"
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Sign Up</span>
        </button>
      </div>

      {authMode === "signin" ? (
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
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Full Name + Primary Handle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-name"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#FAF6EE]"
              >
                Your Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarchi Bhabhor"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-sans text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-handle"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#FAF6EE]"
              >
                Creator Handle
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-handle"
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@aarchicreates"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Email + Primary Niche */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-email"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#FAF6EE]"
              >
                Creator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@creators.in"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-niche"
                className="block font-jetbrains text-[11px] font-bold uppercase text-[#FAF6EE]"
              >
                Primary Niche
              </label>
              <select
                id="creator-signup-niche"
                value={primaryNiche}
                onChange={(e) => setPrimaryNiche(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-jetbrains text-xs font-bold text-[#1C1715] focus:outline-none focus:border-[#EAA023]"
              >
                <option>Skincare</option>
                <option>Lifestyle</option>
                <option>Fitness</option>
                <option>Streetwear</option>
                <option>Tech</option>
              </select>
            </div>
          </div>

          {/* Row 3: Create Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="creator-signup-password"
              className="block font-jetbrains text-[11px] font-bold uppercase text-[#FAF6EE]"
            >
              Create Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-signup-password"
                type={showSignupPassword ? "text" : "password"}
                required
                minLength={6}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#EAA023]"
              />
              <button
                type="button"
                onClick={() => setShowSignupPassword((prev) => !prev)}
                aria-label={showSignupPassword ? "Hide password" : "Show password"}
                className="p-1 text-[#766E6A] hover:text-[#1C1715] absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] shadow-retro font-spaceGrotesk font-bold text-xs uppercase hover:bg-[#0F2217] flex items-center justify-center gap-2 transition-all"
          >
            <span>{submitting ? "Creating Studio..." : "Create Creator Account"}</span>
            <ArrowRight className="w-4 h-4 text-[#EAA023]" />
          </button>
        </form>
      )}

      <div className="pt-3 border-t border-[#FAF6EE]/20 flex items-center justify-between text-[11px] font-jetbrains text-[#FAF6EE]/75">
        <span>Frontend preview · No backend needed</span>
        <Link href="/creator/dashboard" className="font-bold text-[#EAA023] hover:underline">
          Direct Dashboard →
        </Link>
      </div>
    </div>
  );
}
