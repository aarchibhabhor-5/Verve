"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StyledSelect from "@/components/ui/StyledSelect";
import {
  AlertCircle,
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
import { apiPost, ApiError, type AuthSessionPayload } from "@/lib/apiClient";

type AuthMode = "signin" | "signup";

export default function CreatorLoginForm() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("signin");

  // Sign In state
  const [email, setEmail] = useState("creator@demo.com");
  const [password, setPassword] = useState("Demo@1234");
  const [showPassword, setShowPassword] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState("");
  const [handle, setHandle] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [primaryNiche, setPrimaryNiche] = useState("Skincare");
  const [signupPassword, setSignupPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (authMode === "signin") {
        const res = await apiPost<AuthSessionPayload>("/api/v1/auth/login", {
          email,
          password
        });
        if (res.user.accountType !== "CREATOR") {
          await apiPost("/api/v1/auth/logout").catch(() => undefined);
          setErrorMsg("This email belongs to a Brand organization. Please use Brand Login.");
          return;
        }
        router.push("/creator/dashboard");
      } else {
        await apiPost<AuthSessionPayload>("/api/v1/auth/register", {
          accountType: "CREATOR",
          name: fullName,
          email: signupEmail,
          password: signupPassword,
          handle,
          primaryNiche
        });
        router.push("/creator/dashboard");
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Authentication failed. Check API server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="clay-card-coral text-white p-6 sm:p-8 space-y-6">
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full clay-btn-sunny text-[11px] font-jetbrains font-bold text-[#1C1715]">
          <Sparkles className="w-3.5 h-3.5 text-[#7A4900]" />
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
          onClick={() => {
            setAuthMode("signin");
            setErrorMsg(null);
          }}
          className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signin"
              ? "clay-btn-sunny text-[#1C1715]"
              : "text-white/85 hover:text-white"
          }`}
        >
          <span>Sign In / Login</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setAuthMode("signup");
            setErrorMsg(null);
          }}
          className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signup"
              ? "clay-btn-sunny text-[#1C1715]"
              : "text-white/85 hover:text-white"
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Sign Up</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-2xl bg-[#FFFDF9] border-2 border-[#1C1715] text-[#881A20] font-jetbrains text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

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
              <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@creators.in"
                className="clay-input w-full pl-10 pr-4 py-3 font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A]"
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
              <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-login-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="clay-input w-full pl-10 pr-10 py-3 font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="p-1 text-[#766E6A] hover:text-[#1C1715] absolute right-3 top-1/2 -translate-y-1/2"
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
                className="block font-jetbrains text-[11px] font-bold uppercase text-white"
              >
                Your Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarchi Bhabhor"
                  className="clay-input w-full pl-9 pr-3 py-2.5 font-sans text-xs text-[#1C1715] placeholder:text-[#766E6A]"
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
                <AtSign className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-handle"
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@aarchicreates"
                  className="clay-input w-full pl-9 pr-3 py-2.5 font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A]"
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
                <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="creator-signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@creators.in"
                  className="clay-input w-full pl-9 pr-3 py-2.5 font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A]"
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
              <StyledSelect
                id="creator-signup-niche"
                ariaLabel="Primary niche"
                variant="clay"
                value={primaryNiche}
                onChange={setPrimaryNiche}
                options={[
                  { value: "Skincare", label: "Skincare" },
                  { value: "Lifestyle", label: "Lifestyle" },
                  { value: "Fitness", label: "Fitness" },
                  { value: "Streetwear", label: "Streetwear" },
                  { value: "Tech", label: "Tech" }
                ]}
              />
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
              <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="creator-signup-password"
                type={showSignupPassword ? "text" : "password"}
                required
                minLength={8}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="clay-input w-full pl-10 pr-10 py-2.5 font-jetbrains text-xs text-[#1C1715] placeholder:text-[#766E6A]"
              />
              <button
                type="button"
                onClick={() => setShowSignupPassword((prev) => !prev)}
                aria-label={showSignupPassword ? "Hide password" : "Show password"}
                className="p-1 text-[#766E6A] hover:text-[#1C1715] absolute right-3 top-1/2 -translate-y-1/2"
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
            <ArrowRight className="w-4 h-4 text-[#F7BE54]" />
          </button>
        </form>
      )}

      <div className="pt-3 border-t border-white/25 flex items-center justify-between text-[11px] font-jetbrains text-white/85">
        <span>Demo: creator@demo.com · Demo@1234</span>
        <Link href="/brand/login" className="font-bold text-[#F7BE54] hover:underline">
          Brand Login →
        </Link>
      </div>
    </div>
  );
}
