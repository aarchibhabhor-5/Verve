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
    <div className="clay-card-coral text-white p-6 sm:p-8 space-y-6">
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full clay-btn-sunny text-[11px] font-jetbrains font-bold text-[#322C2A]">
          <Sparkles className="w-3.5 h-3.5 text-[#5C4726]" />
          <span>CREATOR AUTH · CREATOR STUDIO</span>
        </div>

        <h1 className="font-bricolage font-extrabold text-3xl sm:text-4xl tracking-tight text-white leading-tight drop-shadow-[0_2px_4px_rgba(146,24,34,0.3)]">
          Creator Studio Login
        </h1>

        <p className="text-xs font-sans text-white/90 leading-relaxed">
          Sign in to track pre-funded escrow deals, fix revision markers, and withdraw verified payouts.
        </p>
      </div>

      {/* Mode Switcher: Sign In / Login vs Sign Up */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-full bg-black/15 shadow-[inset_0_3px_8px_rgba(120,18,26,0.35)] font-jetbrains text-xs">
        <button
          type="button"
          onClick={() => setAuthMode("signin")}
          className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signin"
              ? "clay-btn-sunny text-[#322C2A]"
              : "text-white/85 hover:text-white"
          }`}
        >
          <span>Sign In / Login</span>
        </button>
        <button
          type="button"
          onClick={() => setAuthMode("signup")}
          className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signup"
              ? "clay-btn-sunny text-[#322C2A]"
              : "text-white/85 hover:text-white"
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
              className="block font-jetbrains text-[11px] font-bold uppercase text-white"
            >
              Creator Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#7C746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@creators.in"
                className="clay-input w-full pl-10 pr-4 py-3 font-jetbrains text-xs text-[#322C2A] placeholder:text-[#8E84A6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-jetbrains text-[11px]">
              <label
                htmlFor="creator-login-password"
                className="font-bold uppercase text-white"
              >
                Password
              </label>
              <span className="text-white/80">Demo pre-filled</span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7C746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-login-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="clay-input w-full pl-10 pr-10 py-3 font-jetbrains text-xs text-[#322C2A] placeholder:text-[#8E84A6]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="p-1 text-[#7C746E] hover:text-[#322C2A] absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="clay-btn clay-btn-sunny w-full py-3.5 px-5 font-spaceGrotesk font-bold text-xs uppercase flex items-center justify-center gap-2"
          >
            <span>{submitting ? "Entering Studio..." : "Login to Creator Dashboard"}</span>
            <ArrowRight className="w-4 h-4 text-[#961622]" />
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Full Name + Primary Handle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-name"
                className="block font-jetbrains text-[11px] font-bold uppercase text-white"
              >
                Your Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#7C746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarchi Bhabhor"
                  className="clay-input w-full pl-9 pr-3 py-2.5 font-sans text-xs text-[#322C2A] placeholder:text-[#8E84A6]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-handle"
                className="block font-jetbrains text-[11px] font-bold uppercase text-white"
              >
                Creator Handle
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-[#7C746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-handle"
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@aarchicreates"
                  className="clay-input w-full pl-9 pr-3 py-2.5 font-jetbrains text-xs text-[#322C2A] placeholder:text-[#8E84A6]"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Email + Primary Niche */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-email"
                className="block font-jetbrains text-[11px] font-bold uppercase text-white"
              >
                Creator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7C746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@creators.in"
                  className="clay-input w-full pl-9 pr-3 py-2.5 font-jetbrains text-xs text-[#322C2A] placeholder:text-[#8E84A6]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="creator-signup-niche"
                className="block font-jetbrains text-[11px] font-bold uppercase text-white"
              >
                Primary Niche
              </label>
              <select
                id="creator-signup-niche"
                value={primaryNiche}
                onChange={(e) => setPrimaryNiche(e.target.value)}
                className="clay-input w-full px-3 py-2.5 font-jetbrains text-xs font-bold text-[#322C2A]"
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
              className="block font-jetbrains text-[11px] font-bold uppercase text-white"
            >
              Create Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7C746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-signup-password"
                type={showSignupPassword ? "text" : "password"}
                required
                minLength={6}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="clay-input w-full pl-10 pr-10 py-2.5 font-jetbrains text-xs text-[#322C2A] placeholder:text-[#8E84A6]"
              />
              <button
                type="button"
                onClick={() => setShowSignupPassword((prev) => !prev)}
                aria-label={showSignupPassword ? "Hide password" : "Show password"}
                className="p-1 text-[#7C746E] hover:text-[#322C2A] absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="clay-btn clay-btn-mint w-full py-3.5 px-5 font-spaceGrotesk font-bold text-xs uppercase flex items-center justify-center gap-2"
          >
            <span>{submitting ? "Creating Studio..." : "Create Creator Account"}</span>
            <ArrowRight className="w-4 h-4 text-[#EFE1C4]" />
          </button>
        </form>
      )}

      <div className="pt-3 border-t border-white/25 flex items-center justify-between text-[11px] font-jetbrains text-white/85">
        <span>Frontend preview · No backend needed</span>
        <Link href="/creator/dashboard" className="font-bold text-[#EFE1C4] hover:underline">
          Direct Dashboard →
        </Link>
      </div>
    </div>
  );
}
