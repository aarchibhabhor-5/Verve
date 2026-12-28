import crypto from "crypto";
import type { OrgRole } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import {
  OrganizationModel,
  UserModel,
  type OrganizationDocument,
  type UserDocument
} from "../../models";
import { hashPassword, slugifyOrgName, verifyPassword } from "../../utils/crypto";
import { signAuthToken, signSocketToken } from "../../utils/jwt";

export interface AuthSessionResult {
  token: string;
  user: Record<string, unknown>;
  organization: OrganizationDocument | null;
  orgRole: OrgRole | null;
  showBrandOpening: boolean;
}

async function resolveUniqueOrgSlug(
  explicitSlug: string | undefined,
  orgName: string
): Promise<string> {
  if (explicitSlug) {
    const taken = await OrganizationModel.exists({ slug: explicitSlug });
    if (taken) {
      throw new AppError(409, "ORG_SLUG_EXISTS", "An organization with this slug already exists");
    }
    return explicitSlug;
  }

  const base = slugifyOrgName(orgName);
  const exists = await OrganizationModel.exists({ slug: base });
  if (!exists) return base;

  return `${base}-${crypto.randomBytes(2).toString("hex")}`;
}

export async function registerUser(
  input:
    | {
        accountType: "BRAND";
        name: string;
        email: string;
        password: string;
        orgName: string;
        orgSlug?: string;
        productCategory: string;
      }
    | {
        accountType: "CREATOR";
        name: string;
        email: string;
        password: string;
        handle: string;
        primaryNiche: string;
      },
  env: AppEnv
): Promise<AuthSessionResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.exists({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);

  if (input.accountType === "BRAND") {
    const slug = await resolveUniqueOrgSlug(input.orgSlug, input.orgName);
    const user = await UserModel.create({
      email: normalizedEmail,
      passwordHash,
      name: input.name,
      accountType: "BRAND",
      onboardingComplete: true
    });

    let org: OrganizationDocument;
    try {
      org = await OrganizationModel.create({
        name: input.orgName,
        slug,
        planTier: "FREE",
        productCategory: input.productCategory,
        walletBalance: 0,
        lockedBalance: 0,
        members: [{ userId: user._id, role: "OWNER", joinedAt: new Date() }]
      });
      user.currentOrgId = org._id;
      await user.save();
    } catch (err) {
      await UserModel.deleteOne({ _id: user._id }).catch(() => undefined);
      throw err;
    }

    const orgIdStr = org._id.toString();
    const token = signAuthToken(
      {
        sub: user._id.toString(),
        accountType: "BRAND",
        orgId: orgIdStr,
        orgRole: "OWNER"
      },
      env.JWT_SECRET
    );

    return {
      token,
      user: user.toJSON() as unknown as Record<string, unknown>,
      organization: org,
      orgRole: "OWNER",
      showBrandOpening: true
    };
  }

  const creator = await UserModel.create({
    email: normalizedEmail,
    passwordHash,
    name: input.name,
    accountType: "CREATOR",
    onboardingComplete: false,
    creatorProfile: {
      displayName: input.name,
      tagline: "",
      bio: "",
      niches: [input.primaryNiche],
      handles: [
        {
          platform: "YOUTUBE",
          handle: input.handle,
          followers: 0,
          engagementRate: 0,
          verified: false
        }
      ],
      audience: { topCities: [], ageSplit: [], genderSplit: [] },
      portfolio: [],
      reliabilityScore: 95,
      stats: { completed: 0, breached: 0, onTimeDrafts: 0, totalDrafts: 0 },
      payoutDetails: { method: "UPI" }
    }
  });

  const token = signAuthToken(
    {
      sub: creator._id.toString(),
      accountType: "CREATOR",
      orgId: null,
      orgRole: null
    },
    env.JWT_SECRET
  );

  return {
    token,
    user: creator.toJSON() as unknown as Record<string, unknown>,
    organization: null,
    orgRole: null,
    showBrandOpening: false
  };
}

async function resolveBrandMembership(user: UserDocument): Promise<{
  organization: OrganizationDocument | null;
  orgRole: OrgRole | null;
}> {
  if (user.accountType !== "BRAND") {
    return { organization: null, orgRole: null };
  }

  const org = user.currentOrgId
    ? await OrganizationModel.findById(user.currentOrgId)
    : await OrganizationModel.findOne({ "members.userId": user._id });

  if (!org) return { organization: null, orgRole: null };
  const member = org.members.find((m) => m.userId.toString() === user._id.toString());
  return {
    organization: org,
    orgRole: member?.role ?? null
  };
}

export async function loginUser(
  email: string,
  password: string,
  env: AppEnv
): Promise<AuthSessionResult> {
  const user = await UserModel.findOne({ email: email.trim().toLowerCase() });
  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const { organization, orgRole } = await resolveBrandMembership(user);
  const orgIdStr = organization ? organization._id.toString() : null;

  const token = signAuthToken(
    {
      sub: user._id.toString(),
      accountType: user.accountType,
      orgId: orgIdStr,
      orgRole
    },
    env.JWT_SECRET
  );

  return {
    token,
    user: user.toJSON() as unknown as Record<string, unknown>,
    organization,
    orgRole,
    showBrandOpening: user.accountType === "BRAND"
  };
}

export async function getAuthenticatedProfile(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "User session is no longer valid");
  }
  const { organization, orgRole } = await resolveBrandMembership(user);
  return {
    user: user.toJSON() as unknown as Record<string, unknown>,
    organization,
    orgRole
  };
}

export async function issueSocketAuthToken(userId: string, env: AppEnv): Promise<{
  token: string;
  expiresInSec: number;
}> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "User session is no longer valid");
  }
  const { organization } = await resolveBrandMembership(user);
  const token = signSocketToken(
    {
      sub: user._id.toString(),
      accountType: user.accountType,
      orgId: organization ? organization._id.toString() : null
    },
    env.JWT_SECRET
  );

  return { token, expiresInSec: 300 };
}
