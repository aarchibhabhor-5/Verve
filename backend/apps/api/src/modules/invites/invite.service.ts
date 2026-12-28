import type { AppEnv } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import type { AuthenticatedContext } from "../../middleware/auth";
import {
  InviteModel,
  OrganizationModel,
  UserModel,
  type OrganizationDocument
} from "../../models";
import { hashPassword, hashToken, maskEmail } from "../../utils/crypto";
import { signAuthToken } from "../../utils/jwt";

export type InviteTokenState = "VALID" | "EXPIRED" | "USED";

export interface InviteInspectionResponse {
  status: InviteTokenState;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  invitedRole: string;
  invitedBy: string;
  emailMasked: string;
  expiresAt: string;
}

export async function inspectInviteToken(rawToken: string): Promise<InviteInspectionResponse> {
  const tokenHash = hashToken(rawToken);
  const invite = await InviteModel.findOne({ tokenHash })
    .populate("orgId", "name slug")
    .populate("invitedBy", "name");

  if (!invite) {
    throw new AppError(404, "INVITE_NOT_FOUND", "Invitation token not found");
  }

  const org = invite.orgId as unknown as { _id: { toString(): string }; name: string; slug: string };
  const inviter = invite.invitedBy as unknown as { name?: string };

  const status: InviteTokenState = invite.acceptedAt
    ? "USED"
    : invite.expiresAt.getTime() <= Date.now()
      ? "EXPIRED"
      : "VALID";

  return {
    status,
    organization: {
      id: org._id.toString(),
      name: org.name,
      slug: org.slug
    },
    invitedRole: invite.role,
    invitedBy: inviter?.name ?? "Organization Owner",
    emailMasked: maskEmail(invite.email),
    expiresAt: invite.expiresAt.toISOString()
  };
}

export async function acceptInviteToken(
  rawToken: string,
  body: { mode: "new_user"; name: string; password: string } | { mode: "existing_user" },
  currentAuth: AuthenticatedContext | undefined,
  env: AppEnv
): Promise<{
  token: string;
  user: Record<string, unknown>;
  organization: OrganizationDocument;
  orgRole: string;
}> {
  const tokenHash = hashToken(rawToken);
  const invite = await InviteModel.findOne({ tokenHash });
  if (!invite) {
    throw new AppError(404, "INVITE_NOT_FOUND", "Invitation token not found");
  }
  if (invite.acceptedAt) {
    throw new AppError(409, "INVITE_ALREADY_USED", "This invitation has already been accepted");
  }
  if (invite.expiresAt.getTime() <= Date.now()) {
    throw new AppError(410, "INVITE_EXPIRED", "This invitation link has expired");
  }

  const org = await OrganizationModel.findById(invite.orgId);
  if (!org) {
    throw new AppError(404, "ORG_NOT_FOUND", "Invited organization no longer exists");
  }

  if (body.mode === "new_user") {
    const existing = await UserModel.findOne({ email: invite.email });
    if (existing) {
      throw new AppError(
        409,
        "ACCOUNT_EXISTS_LOGIN_REQUIRED",
        "An account with this email already exists. Sign in and accept as an existing user."
      );
    }

    const passwordHash = await hashPassword(body.password);
    const user = await UserModel.create({
      email: invite.email,
      passwordHash,
      name: body.name,
      accountType: "BRAND",
      currentOrgId: org._id,
      onboardingComplete: true
    });

    org.members.push({ userId: user._id, role: invite.role, joinedAt: new Date() });
    await org.save();

    invite.acceptedAt = new Date();
    await invite.save();

    const token = signAuthToken(
      {
        sub: user._id.toString(),
        accountType: "BRAND",
        orgId: org._id.toString(),
        orgRole: invite.role
      },
      env.JWT_SECRET
    );

    return {
      token,
      user: user.toJSON() as unknown as Record<string, unknown>,
      organization: org,
      orgRole: invite.role
    };
  }

  if (!currentAuth) {
    throw new AppError(401, "UNAUTHORIZED", "Sign in first to accept as an existing user");
  }

  const user = await UserModel.findById(currentAuth.userId);
  if (!user || user.accountType !== "BRAND") {
    throw new AppError(403, "FORBIDDEN", "Only Brand accounts can accept organization team invites");
  }
  if (user.email !== invite.email) {
    throw new AppError(
      403,
      "INVITE_EMAIL_MISMATCH",
      "Signed-in email does not match the invited email address"
    );
  }

  const existingMember = org.members.find((m) => m.userId.toString() === user._id.toString());
  if (existingMember) {
    existingMember.role = invite.role;
  } else {
    org.members.push({ userId: user._id, role: invite.role, joinedAt: new Date() });
  }
  await org.save();

  user.currentOrgId = org._id;
  await user.save();

  invite.acceptedAt = new Date();
  await invite.save();

  const token = signAuthToken(
    {
      sub: user._id.toString(),
      accountType: "BRAND",
      orgId: org._id.toString(),
      orgRole: invite.role
    },
    env.JWT_SECRET
  );

  return {
    token,
    user: user.toJSON() as unknown as Record<string, unknown>,
    organization: org,
    orgRole: invite.role
  };
}
