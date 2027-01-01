"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StyledSelect from "@/components/ui/StyledSelect";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus
} from "lucide-react";
import { apiPost, ApiError, type AuthSessionPayload } from "@/lib/apiClient";
import { clearBrandLoginIntroPending, markBrandLoginIntroPending } from "@/lib/brandSession";

type AuthMode = "signin" | "signup";

function slugifyOrg(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function BrandLoginForm() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("signin");

  // Sign In state
  const [email, setEmail] = useState("owner@demo.com");
  const [password, setPassword] = useState("Demo@1234");
  const [showPassword, setShowPassword] = useState(false);

  // Sign Up state
  const [fullName, setFullName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [orgCategory, setOrgCategory] = useState("Skincare & Beauty");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiPost<AuthSessionPayload>("/api/v1/auth/login", {
        email,
        password
      });
      if (res.user.accountType !== "BRAND") {
        await apiPost("/api/v1/auth/logout").catch(() => undefined);
        setErrorMsg("This email belongs to a Creator account. Please use Creator Login.");
        return;
      }
      if (res.showBrandOpening === false) {
        clearBrandLoginIntroPending();
        router.push("/brand/dashboard");
      } else {
        markBrandLoginIntroPending();
        router.push("/brand/opening");
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to reach Verve API.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiPost<AuthSessionPayload>("/api/v1/auth/register", {
        accountType: "BRAND",
        name: fullName,
        email: signupEmail,
        password: signupPassword,
        orgName,
        ...(orgSlug ? { orgSlug } : {}),
        productCategory: orgCategory
      });
      if (res.showBrandOpening === false) {
        clearBrandLoginIntroPending();
        router.push("/brand/dashboard");
      } else {
        markBrandLoginIntroPending();
        router.push("/brand/opening");
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to register brand account.");
    } finally {
      setSubmitting(false);
    }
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

      {/* Mode Switcher: Sign In / Login vs Sign Up */}
      <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl font-mono text-xs">
        <button
          type="button"
          onClick={() => {
            setAuthMode("signin");
            setErrorMsg(null);
          }}
          className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signin"
              ? "bg-[#5E1015] text-[#FAF6EE] shadow-retro-sm"
              : "text-[#453E3B] hover:text-[#1C1715]"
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
          className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            authMode === "signup"
              ? "bg-[#5E1015] text-[#FAF6EE] shadow-retro-sm"
              : "text-[#453E3B] hover:text-[#1C1715]"
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Sign Up</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[#F9ECEC] border-2 border-[#881A20] text-[#881A20] font-mono text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {authMode === "signin" ? (
        <form onSubmit={handleSignInSubmit} className="space-y-4">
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
      ) : (
        <form onSubmit={handleSignUpSubmit} className="space-y-4">
          {/* Row 1: Full Name + Organization Name side-by-side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="brand-signup-name"
                className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
              >
                Your Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="brand-signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Arun Mehta"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-sans text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="brand-signup-org"
                className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
              >
                Organization Name
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="brand-signup-org"
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => {
                    setOrgName(e.target.value);
                    setOrgSlug(slugifyOrg(e.target.value));
                  }}
                  placeholder="SkinCare Co."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-sans text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015]"
                />
              </div>
              {orgSlug && (
                <p className="font-mono text-[10px] text-[#766E6A] truncate">
                  URL: <strong className="text-[#173020]">verve.in/b/{orgSlug}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Work Email (below Full Name) + Primary D2C Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="brand-signup-email"
                className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#766E6A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="brand-signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="brand-signup-category"
                className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
              >
                Primary D2C Category
              </label>
              <StyledSelect
                id="brand-signup-category"
                ariaLabel="Primary D2C Category"
                variant="retro"
                value={orgCategory}
                onChange={setOrgCategory}
                options={[
                  { value: "Skincare & Beauty", label: "Skincare & Beauty" },
                  { value: "Streetwear & Apparel", label: "Streetwear & Apparel" },
                  { value: "Food, Beverage & Nutrition", label: "Food, Beverage & Nutrition" },
                  { value: "Consumer Tech & Audio", label: "Consumer Tech & Audio" }
                ]}
              />
            </div>
          </div>

          {/* Row 3: Password (below Email) */}
          <div className="space-y-1.5">
            <label
              htmlFor="brand-signup-password"
              className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
            >
              Create Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="brand-signup-password"
                type={showSignupPassword ? "text" : "password"}
                required
                minLength={8}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] placeholder:text-[#766E6A] focus:outline-none focus:border-[#5E1015]"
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
            className="retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] shadow-retro font-mono font-bold text-xs uppercase hover:bg-[#0F2217] flex items-center justify-center gap-2 transition-all"
          >
            <span>{submitting ? "Creating Workspace..." : "Create Brand Workspace"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      <div className="pt-3 border-t border-[#1C1715]/15 flex items-center justify-between text-[11px] font-mono text-[#766E6A]">
        <span>Demo: owner@demo.com · Demo@1234</span>
        <Link href="/creator/login" className="font-bold text-[#173020] hover:underline">
          Creator Login →
        </Link>
      </div>
    </div>
  );
}
