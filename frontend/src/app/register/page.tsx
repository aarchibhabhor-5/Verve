"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { markBrandLoginIntroPending } from "@/lib/brandSession";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  User
} from "lucide-react";

type RegisterRole = "brand" | "creator";
type PayoutMethod = "UPI" | "BANK";

interface CreatorHandleDraft {
  platform: "YOUTUBE" | "INSTAGRAM";
  handle: string;
  followers: string;
  engagementRate: string;
}

interface RegisterDraftState {
  step: 1 | 2;
  role: RegisterRole;
  fullName: string;
  email: string;
  orgName: string;
  orgSlug: string;
  slugTouched: boolean;
  orgCategory: string;
  handles: CreatorHandleDraft[];
  niches: string[];
  payoutMethod: PayoutMethod;
  upiId: string;
  accountNumber: string;
  ifsc: string;
}

const STORAGE_KEY = "verve_register_draft_v1";
const CREATOR_NICHES = ["Skincare", "Lifestyle", "Streetwear", "Tech", "Fitness", "Food & Coffee"];

function slugifyOrg(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function RegisterWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryRole = searchParams.get("role") === "creator" ? "creator" : "brand";

  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<RegisterRole>(queryRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Step 2 — Brand Onboarding
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [orgCategory, setOrgCategory] = useState("Skincare & Beauty");

  // Step 2 — Creator Onboarding
  const [handles, setHandles] = useState<CreatorHandleDraft[]>([
    { platform: "YOUTUBE", handle: "@aarchicreates", followers: "148000", engagementRate: "6.8" }
  ]);
  const [niches, setNiches] = useState<string[]>(["Skincare", "Lifestyle"]);
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>("UPI");
  const [upiId, setUpiId] = useState("aarchi@okhdfcbank");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("HDFC0001294");

  const [resumedNotice, setResumedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync URL ?role= when no saved onboarding draft is active
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<RegisterDraftState>;
        if (saved.step === 2 && saved.role) {
          setStep(2);
          setRole(saved.role);
          setFullName(saved.fullName || "");
          setEmail(saved.email || "");
          setOrgName(saved.orgName || "");
          setOrgSlug(saved.orgSlug || "");
          setSlugTouched(Boolean(saved.slugTouched));
          setOrgCategory(saved.orgCategory || "Skincare & Beauty");
          if (saved.handles?.length) setHandles(saved.handles);
          if (saved.niches?.length) setNiches(saved.niches);
          setPayoutMethod(saved.payoutMethod || "UPI");
          setUpiId(saved.upiId || "aarchi@okhdfcbank");
          setAccountNumber(saved.accountNumber || "");
          setIfsc(saved.ifsc || "HDFC0001294");
          setResumedNotice(true);
          return;
        }
      }
    } catch {
      // Ignore invalid localStorage draft
    }
    setRole(queryRole);
  }, [queryRole]);

  // Persist Step 2 progress so returning users resume cleanly per PRD 12.2
  useEffect(() => {
    if (step !== 2) return;
    try {
      const draft: RegisterDraftState = {
        step,
        role,
        fullName,
        email,
        orgName,
        orgSlug,
        slugTouched,
        orgCategory,
        handles,
        niches,
        payoutMethod,
        upiId,
        accountNumber,
        ifsc
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    step,
    role,
    fullName,
    email,
    orgName,
    orgSlug,
    slugTouched,
    orgCategory,
    handles,
    niches,
    payoutMethod,
    upiId,
    accountNumber,
    ifsc
  ]);

  const handleOrgNameChange = (value: string) => {
    setOrgName(value);
    if (!slugTouched) {
      setOrgSlug(slugifyOrg(value));
    }
  };

  const toggleNiche = (niche: string) => {
    setNiches((prev) =>
      prev.includes(niche)
        ? prev.length > 1
          ? prev.filter((n) => n !== niche)
          : prev
        : [...prev, niche]
    );
  };

  const addHandleRow = () => {
    setHandles((prev) => [
      ...prev,
      { platform: "INSTAGRAM", handle: "", followers: "", engagementRate: "" }
    ]);
  };

  const removeHandleRow = (idx: number) => {
    setHandles((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const updateHandle = (idx: number, patch: Partial<CreatorHandleDraft>) => {
    setHandles((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setErrorMsg("Enter your name, email, and a password of at least 6 characters.");
      return;
    }
    setErrorMsg(null);
    setStep(2);
  };

  const handleResetDraft = () => {
    localStorage.removeItem(STORAGE_KEY);
    setResumedNotice(false);
    setStep(1);
    setErrorMsg(null);
  };

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === "brand") {
      if (!orgName.trim() || !orgSlug.trim()) {
        setErrorMsg("Please enter an organization name and workspace slug.");
        return;
      }
      setErrorMsg(null);
      setSubmitting(true);
      localStorage.removeItem(STORAGE_KEY);
      markBrandLoginIntroPending();
      router.push("/brand/opening");
      return;
    }

    if (!handles.some((h) => h.handle.trim())) {
      setErrorMsg("Add at least one verified social handle to publish your media kit.");
      return;
    }
    if (payoutMethod === "UPI" && !upiId.includes("@")) {
      setErrorMsg("Enter a valid UPI ID (for example, name@okhdfcbank).");
      return;
    }
    if (payoutMethod === "BANK" && (!accountNumber.trim() || !ifsc.trim())) {
      setErrorMsg("Enter both bank account number and IFSC code.");
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    localStorage.removeItem(STORAGE_KEY);
    router.push("/creator/dashboard");
  };

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-bebas text-3xl tracking-tight text-[#5E1015] leading-none">
            VERVE.
          </span>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F8ECEE] border border-[#1C1715] px-2 py-0.5 rounded-full text-[#5E1015]">
            ONBOARDING
          </span>
        </Link>

        <div className="flex items-center gap-4 text-xs font-mono font-bold">
          <Link href="/login" className="text-[#453E3B] hover:text-[#5E1015] transition-colors">
            Already registered? Log In →
          </Link>
        </div>
      </header>

      {/* Main Card */}
      <main className="max-w-xl w-full mx-auto my-8">
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6">
          {/* Step Progress Strip */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b-2 border-[#1C1715]/15">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
              <span
                className={`px-2.5 py-0.5 rounded-full border border-[#1C1715] ${
                  step === 1 ? "bg-[#EAA023] text-[#1C1715]" : "bg-[#E8F1EC] text-[#173020]"
                }`}
              >
                01. ACCOUNT
              </span>
              <span className="text-[#766E6A]">→</span>
              <span
                className={`px-2.5 py-0.5 rounded-full border border-[#1C1715] ${
                  step === 2 ? "bg-[#EAA023] text-[#1C1715]" : "bg-[#FAF6EE] text-[#766E6A]"
                }`}
              >
                02. {role === "brand" ? "ORG SETUP" : "CREATOR KIT"}
              </span>
            </div>

            {resumedNotice && step === 2 && (
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#881A20] hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Start Fresh</span>
              </button>
            )}
          </div>

          {resumedNotice && step === 2 && (
            <div className="bg-[#FFF4DD] border border-[#EAA023] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#1C1715] flex items-center justify-between gap-2">
              <span>Resumed incomplete Step 2 onboarding for {email || "your account"}.</span>
            </div>
          )}

          {errorMsg && (
            <div className="bg-[#F9ECEC] border-2 border-[#881A20] rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-[#881A20]">
              {errorMsg}
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleStep1Submit} className="space-y-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E8F1EC] border border-[#173020]/30 text-[11px] font-mono font-bold text-[#173020]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>STEP 1 OF 2 · CREATE VERVE ACCOUNT</span>
                </div>
                <h1 className="font-bricolage font-extrabold text-3xl text-[#1C1715] tracking-tight">
                  Get started with Verve Escrow
                </h1>
                <p className="text-xs font-sans text-[#453E3B]">
                  Choose your portal role and credentials. You will finish workspace setup in Step 2.
                </p>
              </div>

              {/* Role Switcher */}
              <div className="grid grid-cols-2 gap-2.5 p-1.5 bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl">
                <button
                  type="button"
                  onClick={() => setRole("brand")}
                  className={`py-2.5 px-3 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    role === "brand"
                      ? "bg-[#5E1015] text-[#FAF6EE] shadow-retro-sm"
                      : "text-[#453E3B] hover:text-[#1C1715]"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>I&apos;m a Brand</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole("creator")}
                  className={`py-2.5 px-3 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    role === "creator"
                      ? "bg-[#173020] text-[#FAF6EE] shadow-retro-sm"
                      : "text-[#453E3B] hover:text-[#1C1715]"
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[#EAA023]" />
                  <span>I&apos;m a Creator</span>
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-name"
                    className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      placeholder={role === "brand" ? "Arun Mehta" : "Aarchi Bhabhor"}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-sans text-xs text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-email"
                    className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                  >
                    {role === "brand" ? "Work Email" : "Creator Email"}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      placeholder={role === "brand" ? "arun@skincare.co" : "aarchi@creators.in"}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-password"
                    className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                  >
                    Password (Min 6 Characters)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      placeholder="Create a secure password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#766E6A] hover:text-[#1C1715]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className={`retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] shadow-retro font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all ${
                  role === "brand"
                    ? "bg-[#5E1015] text-[#FAF6EE] hover:bg-[#490C10]"
                    : "bg-[#173020] text-[#FAF6EE] hover:bg-[#0F2217]"
                }`}
              >
                <span>Continue to Onboarding</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleCompleteOnboarding} className="space-y-5">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#453E3B] hover:text-[#1C1715]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Step 1</span>
                </button>
                <h1 className="font-bricolage font-extrabold text-3xl text-[#1C1715] tracking-tight">
                  {role === "brand" ? "Set up your Brand Organization" : "Build your Creator Media Kit"}
                </h1>
                <p className="text-xs font-sans text-[#453E3B]">
                  {role === "brand"
                    ? "Create your D2C organization workspace to lock escrow campaigns and invite team members."
                    : "Add your verified handles, niches, and payout account to unlock brand deal applications."}
                </p>
              </div>

              {role === "brand" ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-name"
                      className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                    >
                      Organization Name
                    </label>
                    <input
                      id="org-name"
                      type="text"
                      required
                      placeholder="SkinCare Co."
                      value={orgName}
                      onChange={(e) => handleOrgNameChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-sans text-xs font-bold text-[#1C1715]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-slug"
                      className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                    >
                      Workspace Slug (Auto-generated &amp; Editable)
                    </label>
                    <div className="flex items-center rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] overflow-hidden">
                      <span className="px-3 py-2.5 bg-[#EFE8DA] border-r-2 border-[#1C1715] font-mono text-[11px] font-bold text-[#766E6A]">
                        verve.in/b/
                      </span>
                      <input
                        id="org-slug"
                        type="text"
                        required
                        placeholder="skincare-co"
                        value={orgSlug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setOrgSlug(slugifyOrg(e.target.value));
                        }}
                        className="flex-1 px-3 py-2.5 bg-transparent font-mono text-xs font-bold text-[#1C1715] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="org-cat"
                      className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                    >
                      Primary D2C Category
                    </label>
                    <select
                      id="org-cat"
                      value={orgCategory}
                      onChange={(e) => setOrgCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold text-[#1C1715]"
                    >
                      <option>Skincare &amp; Beauty</option>
                      <option>Streetwear &amp; Apparel</option>
                      <option>Food, Beverage &amp; Nutrition</option>
                      <option>Consumer Tech &amp; Audio</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Social Handles */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold uppercase text-[#453E3B]">
                        Creator Social Handles
                      </span>
                      <button
                        type="button"
                        onClick={addHandleRow}
                        className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#173020] hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Handle</span>
                      </button>
                    </div>

                    {handles.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715]/25 space-y-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            aria-label="Platform"
                            value={row.platform}
                            onChange={(e) =>
                              updateHandle(idx, {
                                platform: e.target.value as "YOUTUBE" | "INSTAGRAM"
                              })
                            }
                            className="px-2.5 py-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715] font-mono text-xs font-bold"
                          >
                            <option value="YOUTUBE">YOUTUBE</option>
                            <option value="INSTAGRAM">INSTAGRAM</option>
                          </select>
                          <input
                            type="text"
                            required
                            placeholder="@handle"
                            value={row.handle}
                            onChange={(e) => updateHandle(idx, { handle: e.target.value })}
                            className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715] font-mono text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            placeholder="Followers (e.g. 148000)"
                            value={row.followers}
                            onChange={(e) => updateHandle(idx, { followers: e.target.value })}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/40 font-mono text-xs"
                          />
                          <input
                            type="text"
                            placeholder="ER % (e.g. 6.8)"
                            value={row.engagementRate}
                            onChange={(e) => updateHandle(idx, { engagementRate: e.target.value })}
                            className="w-28 px-3 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#1C1715]/40 font-mono text-xs"
                          />
                          {handles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeHandleRow(idx)}
                              aria-label="Remove handle"
                              className="p-1.5 text-[#881A20] hover:bg-[#F9ECEC] rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Niches */}
                  <div className="space-y-2">
                    <span className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]">
                      Content Niches
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {CREATOR_NICHES.map((niche) => {
                        const selected = niches.includes(niche);
                        return (
                          <button
                            key={niche}
                            type="button"
                            onClick={() => toggleNiche(niche)}
                            className={`px-3 py-1 rounded-full font-spaceGrotesk text-xs font-bold border-2 transition-all ${
                              selected
                                ? "bg-[#EAA023] text-[#1C1715] border-[#1C1715]"
                                : "bg-[#FAF6EE] text-[#766E6A] border-[#1C1715]/25"
                            }`}
                          >
                            {selected ? "✓ " : "+ "}
                            {niche}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payout Details */}
                  <div className="space-y-2.5 p-4 rounded-xl bg-[#FAF6EE] border-2 border-[#1C1715]/25">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold uppercase text-[#173020] flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5" />
                        Payout Settlement Method (Masked Post-Save)
                      </span>
                      <div className="flex gap-1.5 font-mono text-[10px]">
                        {(["UPI", "BANK"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayoutMethod(m)}
                            className={`px-2.5 py-1 rounded font-bold border ${
                              payoutMethod === m
                                ? "bg-[#173020] text-[#FAF6EE] border-[#1C1715]"
                                : "bg-[#FFFDF9] text-[#766E6A] border-[#1C1715]/30"
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    {payoutMethod === "UPI" ? (
                      <input
                        type="text"
                        required
                        placeholder="creator@okhdfcbank"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715] font-mono text-xs"
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Account Number"
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value)}
                          className="px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715] font-mono text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="IFSC Code"
                          value={ifsc}
                          onChange={(e) => setIfsc(e.target.value)}
                          className="px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#1C1715] font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] shadow-retro font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all ${
                  role === "brand"
                    ? "bg-[#5E1015] text-[#FAF6EE] hover:bg-[#490C10]"
                    : "bg-[#173020] text-[#FAF6EE] hover:bg-[#0F2217]"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {submitting
                    ? "Launching Workspace..."
                    : role === "brand"
                    ? "Launch Brand Workspace →"
                    : "Complete Profile & Enter Studio →"}
                </span>
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] font-mono text-[#766E6A]">
        Verve Protocol · Automated Escrow &amp; Creator Compliance
      </footer>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF6EE] flex items-center justify-center font-mono text-xs text-[#453E3B]">
          Loading onboarding wizard...
        </div>
      }
    >
      <RegisterWizard />
    </Suspense>
  );
}
