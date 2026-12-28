import crypto from "crypto";
import type { OrgRole } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { sendTransactionalEmail } from "../../integrations/email";
import { AppError } from "../../middleware/errorHandler";
import {
  InviteModel,
  OrganizationModel,
  UserModel,
  type OrganizationDocument
} from "../../models";
import { generateInviteToken, slugifyOrgName } from "../../utils/crypto";
import { assertObjectId } from "../../utils/http";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function createOrganizationForBrandUser(
  userId: string,
  input: { name: string; slug?: string; productCategory?: string }
): Promise<OrganizationDocument> {
  const ownerObjectId = assertObjectId(userId, "userId");
  const slug = input.slug ? input.slug : `${slugifyOrgName(input.name)}-${crypto.randomBytes(2).toString("hex")}`;

  const taken = await OrganizationModel.exists({ slug });
  if (taken) {
    throw new AppError(409, "ORG_SLUG_EXISTS", "Organization slug already in use");
  }

  const org = await OrganizationModel.create({
    name: input.name,
    slug,
    planTier: "FREE",
    productCategory: input.productCategory ?? "D2C",
    members: [{ userId: ownerObjectId, role: "OWNER", joinedAt: new Date() }]
  });

  await UserModel.updateOne({ _id: ownerObjectId }, { $set: { currentOrgId: org._id } });
  return org;
}

export async function updateOrganizationProfile(
  org: OrganizationDocument,
  updates: { name?: string; productCategory?: string }
): Promise<OrganizationDocument> {
  if (updates.name !== undefined) org.name = updates.name;
  if (updates.productCategory !== undefined) org.productCategory = updates.productCategory;
  await org.save();
  return org;
}

export async function listOrganizationMembers(org: OrganizationDocument) {
  const memberUserIds = org.members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: memberUserIds } }).select("name email");
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const activeMembers = org.members.map((m) => {
    const u = userMap.get(m.userId.toString());
    return {
      userId: m.userId.toString(),
      name: u?.name ?? "Member",
      email: u?.email ?? "",
      role: m.role,
      joinedAt: m.joinedAt.toISOString(),
      status: "ACTIVE" as const
    };
  });

  const pendingInvites = await InviteModel.find({
    orgId: org._id,
    acceptedAt: null,
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  return {
    members: activeMembers,
    pendingInvites: pendingInvites.map((inv) => ({
      inviteId: inv._id.toString(),
      email: inv.email,
      role: inv.role,
      expiresAt: inv.expiresAt.toISOString(),
      status: "PENDING_INVITE" as const
    }))
  };
}

export async function inviteOrgTeammate(
  org: OrganizationDocument,
  inviterUserId: string,
  input: { email: string; role: OrgRole },
  env: AppEnv
) {
  const targetEmail = input.email.trim().toLowerCase();

  const existingUsers = await UserModel.find({
    _id: { $in: org.members.map((m) => m.userId) },
    email: targetEmail
  });
  if (existingUsers.length > 0) {
    throw new AppError(409, "ALREADY_MEMBER", "This email already belongs to an active team member");
  }

  // Expire prior unaccepted invites for the same org + email so only latest token works
  await InviteModel.deleteMany({ orgId: org._id, email: targetEmail, acceptedAt: null });

  const { rawToken, tokenHash } = generateInviteToken();
  const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

  const invite = await InviteModel.create({
    orgId: org._id,
    email: targetEmail,
    role: input.role,
    tokenHash,
    expiresAt,
    invitedBy: assertObjectId(inviterUserId, "inviterUserId")
  });

  const inviteUrl = `${env.WEB_ORIGIN}/invite/${rawToken}`;
  await sendTransactionalEmail(
    {
      to: targetEmail,
      subject: `You're invited to ${org.name} on Verve (${input.role})`,
      html: `<p>Join <strong>${org.name}</strong> as <strong>${input.role}</strong>: <a href="${inviteUrl}">${inviteUrl}</a></p>`,
      text: `Join ${org.name} as ${input.role}: ${inviteUrl} (expires in 7 days)`
    },
    env
  );

  return {
    inviteId: invite._id.toString(),
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expiresAt.toISOString(),
    inviteUrl: env.NODE_ENV === "production" ? undefined : inviteUrl
  };
}

function countOwners(org: OrganizationDocument): number {
  return org.members.filter((m) => m.role === "OWNER").length;
}

export async function updateOrgMemberRole(
  org: OrganizationDocument,
  targetUserId: string,
  nextRole: OrgRole
) {
  const member = org.members.find((m) => m.userId.toString() === targetUserId);
  if (!member) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "Organization member not found");
  }

  if (member.role === "OWNER" && nextRole !== "OWNER" && countOwners(org) <= 1) {
    throw new AppError(
      409,
      "LAST_OWNER_REQUIRED",
      "Organization must always maintain at least one Owner"
    );
  }

  member.role = nextRole;
  await org.save();

  return {
    userId: member.userId.toString(),
    role: member.role
  };
}

export async function removeOrgMember(org: OrganizationDocument, targetUserId: string): Promise<void> {
  const member = org.members.find((m) => m.userId.toString() === targetUserId);
  if (!member) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "Organization member not found");
  }

  if (member.role === "OWNER" && countOwners(org) <= 1) {
    throw new AppError(
      409,
      "LAST_OWNER_REQUIRED",
      "Cannot remove the sole Owner of the organization"
    );
  }

  org.members = org.members.filter((m) => m.userId.toString() !== targetUserId);
  await org.save();

  await UserModel.updateOne(
    { _id: assertObjectId(targetUserId, "userId"), currentOrgId: org._id },
    { $set: { currentOrgId: null } }
  );
}
