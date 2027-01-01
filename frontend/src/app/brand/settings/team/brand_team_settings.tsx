"use client";

import React, { useEffect, useState } from "react";
import StyledSelect from "@/components/ui/StyledSelect";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  ApiError,
  extractOrgId,
  type AuthSessionPayload
} from "@/lib/apiClient";
import {
  INITIAL_TEAM_MEMBERS,
  TeamMemberRecord,
  OrgRole
} from "@/lib/brandMockData";
import {
  Users,
  MailPlus,
  Shield,
  Trash2,
  Sparkles,
  CheckCircle2,
  Clock
} from "lucide-react";

export default function BrandTeamSettingsPage() {
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("SkinCare Co.");
  const [planTier, setPlanTier] = useState<"FREE" | "PRO" | "SCALE">("PRO");
  const [members, setMembers] = useState<TeamMemberRecord[]>(INITIAL_TEAM_MEMBERS);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("CAMPAIGN_MANAGER");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const loadWorkspaceTeam = async (resolvedOrgId: string) => {
    const res = await apiGet<{
      members: Array<{
        userId: string;
        name: string;
        email: string;
        role: OrgRole;
        joinedAt: string;
        status: "ACTIVE";
      }>;
      pendingInvites: Array<{
        inviteId: string;
        email: string;
        role: OrgRole;
        expiresAt: string;
        status: "PENDING_INVITE";
      }>;
    }>(`/api/v1/orgs/${encodeURIComponent(resolvedOrgId)}/members`);

    const activeRows: TeamMemberRecord[] = res.members.map((m) => ({
      id: m.userId,
      name: m.name,
      email: m.email,
      role: m.role,
      joinedAt: m.joinedAt,
      status: "ACTIVE"
    }));
    const pendingRows: TeamMemberRecord[] = res.pendingInvites.map((inv) => ({
      id: inv.inviteId,
      name: inv.email,
      email: inv.email,
      role: inv.role,
      joinedAt: inv.expiresAt,
      status: "PENDING_INVITE"
    }));
    setMembers([...activeRows, ...pendingRows]);
  };

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const me = await apiGet<AuthSessionPayload>("/api/v1/auth/me");
        const resolvedOrgId = extractOrgId(me.organization);
        if (!active || !me.organization || !resolvedOrgId) return;
        setOrgId(resolvedOrgId);
        setOrgName(me.organization.name);
        if (me.organization.planTier === "FREE" || me.organization.planTier === "PRO" || me.organization.planTier === "SCALE") {
          setPlanTier(me.organization.planTier);
        }
        await loadWorkspaceTeam(resolvedOrgId);
      } catch {
        // Fallback when unauthenticated preview
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  const ownerCount = members.filter(
    (m) => m.role === "OWNER" && m.status === "ACTIVE"
  ).length;

  const handleSaveOrgName = async () => {
    if (orgId) {
      try {
        await apiPatch(`/api/v1/orgs/${encodeURIComponent(orgId)}`, { name: orgName });
        showToast("Organization name saved.");
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Failed to save organization name.");
        return;
      }
    }
    showToast("Organization name saved.");
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      showToast("Enter a valid teammate email address.");
      return;
    }
    if (members.some((m) => m.email.toLowerCase() === email)) {
      showToast("This email is already a member or has a pending invite.");
      return;
    }

    if (orgId) {
      try {
        const res = await apiPost<{ inviteUrl?: string }>(
          `/api/v1/orgs/${encodeURIComponent(orgId)}/invites`,
          { email, role: inviteRole }
        );
        await loadWorkspaceTeam(orgId);
        setInviteEmail("");
        showToast(
          res.inviteUrl
            ? `Invite created (${res.inviteUrl})`
            : `Invite sent to ${email} as ${inviteRole}.`
        );
        return;
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Could not send invite.");
        return;
      }
    }

    setMembers((prev) => [
      ...prev,
      {
        id: `mem-${Date.now()}`,
        name: email,
        email,
        role: inviteRole,
        joinedAt: new Date().toISOString(),
        status: "PENDING_INVITE"
      }
    ]);
    setInviteEmail("");
    showToast(`Invite sent to ${email} as ${inviteRole} (7-day token hashed).`);
  };

  const handleRoleChange = async (member: TeamMemberRecord, nextRole: OrgRole) => {
    if (member.role === "OWNER" && nextRole !== "OWNER" && ownerCount <= 1) {
      showToast("Organization must always keep at least one active Owner.");
      return;
    }
    if (orgId && member.status === "ACTIVE") {
      try {
        await apiPatch(
          `/api/v1/orgs/${encodeURIComponent(orgId)}/members/${encodeURIComponent(member.id)}`,
          { role: nextRole }
        );
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Failed to update role.");
        return;
      }
    }
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m))
    );
    showToast(`Updated ${member.name}'s role to ${nextRole}.`);
  };

  const handleRemove = async (member: TeamMemberRecord) => {
    if (member.role === "OWNER" && member.status === "ACTIVE" && ownerCount <= 1) {
      showToast("Cannot remove the sole Owner of the organization.");
      return;
    }
    if (orgId && member.status === "ACTIVE") {
      try {
        await apiDelete(
          `/api/v1/orgs/${encodeURIComponent(orgId)}/members/${encodeURIComponent(member.id)}`
        );
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Failed to remove member.");
        return;
      }
    }
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    showToast(`Removed ${member.email} from ${orgName}.`);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#5E1015] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Organization Header Card */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 bg-[#F8ECEE] border border-[#5E1015]/30 rounded-full px-3 py-0.5 text-[11px] font-mono font-bold text-[#5E1015]">
            <Shield className="w-3.5 h-3.5" />
            <span>[OWNER_ONLY] · ROLE-BASED ACCESS CONTROL</span>
          </div>
          <h2 className="font-instrument text-4xl sm:text-5xl text-[#1C1715] tracking-tight">
            Team &amp; Workspace Settings
          </h2>
          <p className="text-xs sm:text-sm text-[#453E3B] font-sans">
            Invite Campaign Managers and Finance Reviewers, assign permissions, and manage organization access.
          </p>
        </div>

        <div className="bg-[#FAF6EE] border-2 border-[#1C1715] rounded-xl p-4 shadow-retro-sm shrink-0 space-y-1 font-mono">
          <p className="text-[10px] text-[#766E6A]">ORGANIZATION</p>
          <p className="text-base font-bold text-[#1C1715]">{orgName}</p>
          <span className="inline-block text-[10px] font-bold bg-[#173020] text-[#FAF6EE] px-2 py-0.5 rounded">
            PLAN: {planTier}
          </span>
        </div>
      </div>

      {/* Org Name Update + Invite Member */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
          <h3 className="font-instrument text-2xl text-[#1C1715] border-b border-[#1C1715]/15 pb-2">
            Organization Profile
          </h3>
          <div>
            <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
              Organization Name
            </label>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-sm font-sans text-[#1C1715]"
            />
          </div>
          <button
            onClick={() => void handleSaveOrgName()}
            className="retro-btn px-4 py-2 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs shadow-retro-sm"
          >
            Save Organization
          </button>
        </div>

        <div className="lg:col-span-7 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
          <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-2">
            <h3 className="font-instrument text-2xl text-[#1C1715]">Invite Teammate</h3>
            <span className="text-[10px] font-mono font-bold text-[#766E6A]">EXPIRES IN 7 DAYS</span>
          </div>

          <form onSubmit={handleInvite} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@skincareco.in"
                className="sm:col-span-7 px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-xs font-mono text-[#1C1715]"
              />
              <StyledSelect
                ariaLabel="Invite member role"
                variant="retro"
                className="sm:col-span-5"
                value={inviteRole}
                onChange={(val) => setInviteRole(val as OrgRole)}
                options={[
                  { value: "CAMPAIGN_MANAGER", label: "CAMPAIGN_MANAGER" },
                  { value: "FINANCE_REVIEWER", label: "FINANCE_REVIEWER" },
                  { value: "OWNER", label: "OWNER" }
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-sans text-[#766E6A]">
                Campaign Managers manage briefs &amp; drafts. Finance Reviewers manage wallet &amp; invoices.
              </p>
              <button
                type="submit"
                className="retro-btn px-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs flex items-center gap-1.5 shadow-retro-sm"
              >
                <MailPlus className="w-3.5 h-3.5" />
                <span>Send Invite</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Members Directory */}
      <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-4">
        <div className="border-b-2 border-[#1C1715] pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#5E1015]" />
            <h3 className="font-instrument text-3xl text-[#1C1715]">
              Workspace Members ({members.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#766E6A]">
            Minimum 1 Owner enforced
          </span>
        </div>

        <div className="divide-y divide-[#1C1715]/10">
          {members.map((member) => (
            <div
              key={member.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs flex items-center justify-center border border-[#1C1715] shrink-0">
                  {member.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#1C1715]">{member.name}</p>
                    {member.status === "ACTIVE" ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-[#E8F1EC] text-[#173020] px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        ACTIVE
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold bg-[#FFF4DD] text-[#B8780E] px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3" />
                        INVITE_SENT
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-[#766E6A]">{member.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <StyledSelect
                  ariaLabel={`Change role for ${member.email}`}
                  variant="retro"
                  align="right"
                  className="min-w-[195px]"
                  buttonClassName="py-1.5"
                  value={member.role}
                  onChange={(val) => handleRoleChange(member, val as OrgRole)}
                  options={[
                    { value: "OWNER", label: "OWNER" },
                    { value: "CAMPAIGN_MANAGER", label: "CAMPAIGN_MANAGER" },
                    { value: "FINANCE_REVIEWER", label: "FINANCE_REVIEWER" }
                  ]}
                />

                <button
                  onClick={() => handleRemove(member)}
                  aria-label={`Remove ${member.email}`}
                  className="p-2 rounded-lg border border-[#1C1715]/30 text-rose-700 hover:bg-rose-50 hover:border-rose-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
