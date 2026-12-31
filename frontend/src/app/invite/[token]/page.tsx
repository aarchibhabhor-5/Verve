"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { apiGet, apiPost, ApiError, type AuthSessionPayload } from "@/lib/apiClient";
import { clearBrandLoginIntroPending, markBrandLoginIntroPending } from "@/lib/brandSession";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus
} from "lucide-react";

type InviteState = "VALID" | "EXPIRED" | "USED" | "NOT_FOUND";
type AccountMode = "new_user" | "existing_user";

interface InviteMeta {
  organization: string;
  invitedRole: string;
  invitedBy: string;
  email: string;
}

export default function InviteAcceptancePage() {
  const params = useParams();
  const router = useRouter();
  const rawToken = typeof params?.token === "string" ? params.token : "verve-demo-invite-2026";

  const [inviteState, setInviteState] = useState<InviteState>("VALID");
  const [accountMode, setAccountMode] = useState<AccountMode>("new_user");
  const [fullName, setFullName] = useState("");
  const [existingEmail, setExistingEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inviteMeta, setInviteMeta] = useState<InviteMeta>({
    organization: "SkinCare Co.",
    invitedRole: rawToken.toLowerCase().includes("finance")
      ? "FINANCE_REVIEWER"
      : "CAMPAIGN_MANAGER",
    invitedBy: "Arun Mehta (Owner)",
    email: "new.manager@skincare.co"
  });

  useEffect(() => {
    let active = true;
    async function loadInvite() {
      try {
        const res = await apiGet<{
          status: InviteState;
          organization: { name: string };
          invitedRole: string;
          invitedBy: string;
          emailMasked: string;
        }>(`/api/v1/invites/${encodeURIComponent(rawToken)}`);

        if (!active) return;
        setInviteState(res.status);
        setInviteMeta({
          organization: res.organization.name,
          invitedRole: res.invitedRole,
          invitedBy: res.invitedBy,
          email: res.emailMasked
        });
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setInviteState("NOT_FOUND");
        }
      }
    }
    void loadInvite();
    return () => {
      active = false;
    };
  }, [rawToken]);

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      let res: AuthSessionPayload;
      if (accountMode === "new_user") {
        res = await apiPost<AuthSessionPayload>(
          `/api/v1/invites/${encodeURIComponent(rawToken)}/accept`,
          { mode: "new_user", name: fullName, password }
        );
      } else {
        if (existingEmail.trim() && password) {
          await apiPost("/api/v1/auth/login", {
            email: existingEmail.trim(),
            password
          });
        }
        res = await apiPost<AuthSessionPayload>(
          `/api/v1/invites/${encodeURIComponent(rawToken)}/accept`,
          { mode: "existing_user" }
        );
      }

      if (res.showBrandOpening === false) {
        clearBrandLoginIntroPending();
        router.push("/brand/dashboard");
      } else {
        markBrandLoginIntroPending();
        router.push("/brand/opening");
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Could not accept workspace invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] flex flex-col justify-between p-4 sm:p-8">
      {/* Header */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-bebas text-3xl tracking-tight text-[#5E1015] leading-none">
            VERVE.
          </span>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F8ECEE] border border-[#1C1715] px-2 py-0.5 rounded-full text-[#5E1015]">
            TEAM INVITE
          </span>
        </Link>

        <Link
          href="/login"
          className="text-xs font-mono font-bold text-[#453E3B] hover:text-[#5E1015]"
        >
          Go to Login →
        </Link>
      </header>

      {/* Main Card */}
      <main className="max-w-lg w-full mx-auto my-8 space-y-4">
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg space-y-6">
          {/* Organization & Role Badge Header */}
          <div className="bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#173020]">
                <Building2 className="w-3.5 h-3.5" />
                <span>ORGANIZATION INVITE</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#EAA023] text-[#1C1715] border border-[#1C1715] font-bold">
                ROLE: {inviteMeta.invitedRole}
              </span>
            </div>
            <h1 className="font-bricolage font-extrabold text-2xl sm:text-3xl text-[#1C1715] tracking-tight">
              {inviteMeta.organization}
            </h1>
            <p className="text-xs font-mono text-[#766E6A]">
              Invited by <strong className="text-[#1C1715]">{inviteMeta.invitedBy}</strong> ·{" "}
              {inviteMeta.email}
            </p>
          </div>

          {inviteState === "EXPIRED" || inviteState === "NOT_FOUND" ? (
            <div className="bg-[#F9ECEC] border-2 border-[#881A20] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#881A20]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {inviteState === "NOT_FOUND"
                    ? "[INVITE_NOT_FOUND] · INVALID TOKEN"
                    : "[INVITE_EXPIRED] · TOKEN NO LONGER VALID"}
                </span>
              </div>
              <p className="text-xs font-sans text-[#453E3B] leading-relaxed">
                This invitation link ({rawToken}) is invalid or expired. Ask your organization owner
                ({inviteMeta.invitedBy}) to resend a fresh invite from Team Settings.
              </p>
              <div className="pt-1 flex flex-wrap gap-2">
                <Link
                  href="/login"
                  className="retro-btn bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm"
                >
                  Back to Login
                </Link>
              </div>
            </div>
          ) : inviteState === "USED" ? (
            <div className="bg-[#E8F1EC] border-2 border-[#173020] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#173020]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>[INVITE_ALREADY_ACCEPTED]</span>
              </div>
              <p className="text-xs font-sans text-[#453E3B] leading-relaxed">
                This invite link has already been claimed. Sign in to access{" "}
                <strong>{inviteMeta.organization}</strong>.
              </p>
              <div className="pt-1 flex flex-wrap gap-2">
                <Link
                  href="/brand/dashboard"
                  className="retro-btn bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm"
                >
                  Open Brand Dashboard →
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAcceptInvite} className="space-y-5">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#173020]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>TOKEN VERIFIED · ACCEPT WORKSPACE ACCESS</span>
                </div>
                <p className="text-xs font-sans text-[#453E3B]">
                  New team members set their name &amp; password; existing Verve users can log in
                  to link this organization.
                </p>
              </div>

              {/* New vs Existing User Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setAccountMode("new_user")}
                  className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 ${
                    accountMode === "new_user"
                      ? "bg-[#5E1015] text-[#FAF6EE]"
                      : "text-[#453E3B] hover:text-[#1C1715]"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>New User</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountMode("existing_user")}
                  className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 ${
                    accountMode === "existing_user"
                      ? "bg-[#173020] text-[#FAF6EE]"
                      : "text-[#453E3B] hover:text-[#1C1715]"
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Existing User</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#F9ECEC] border-2 border-[#881A20] text-[#881A20] font-mono text-xs">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-4">
                {accountMode === "new_user" ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="invite-name"
                      className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                    >
                      Your Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="invite-name"
                        type="text"
                        required
                        placeholder="Riya Sen"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-sans text-xs text-[#1C1715]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="invite-existing-email"
                      className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                    >
                      Your Verve Account Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="invite-existing-email"
                        type="email"
                        required
                        placeholder="name@company.com"
                        value={existingEmail}
                        onChange={(e) => setExistingEmail(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715]"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="invite-password"
                    className="block font-mono text-[11px] font-bold uppercase text-[#453E3B]"
                  >
                    {accountMode === "new_user" ? "Set Account Password (min 8 chars)" : "Enter Account Password"}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#766E6A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="invite-password"
                      type="password"
                      required
                      minLength={8}
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs text-[#1C1715]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="retro-btn w-full py-3 px-5 rounded-xl border-2 border-[#1C1715] shadow-retro bg-[#5E1015] hover:bg-[#490C10] text-[#FAF6EE] font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all"
              >
                <span>
                  {submitting
                    ? "Joining Organization..."
                    : `Accept Invite & Join ${inviteMeta.organization}`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Demo State Preview Controls */}
          <div className="pt-4 border-t border-[#1C1715]/15 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#766E6A]">
            <span>Preview token state:</span>
            <div className="flex items-center gap-1.5">
              {(["VALID", "EXPIRED", "USED"] as const).map((stateOption) => (
                <button
                  key={stateOption}
                  type="button"
                  onClick={() => setInviteState(stateOption)}
                  className={`px-2 py-0.5 rounded border font-bold ${
                    inviteState === stateOption
                      ? "bg-[#1C1715] text-[#EAA023] border-[#1C1715]"
                      : "bg-[#FAF6EE] text-[#766E6A] border-[#1C1715]/25"
                  }`}
                >
                  {stateOption}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] font-mono text-[#766E6A]">
        Verve Protocol · Automated Escrow &amp; Creator Compliance
      </footer>
    </div>
  );
}
