import crypto from "crypto";
import type { AddPortfolioClipSchema, UpdateCreatorProfileSchema } from "@verve/shared";
import type { z } from "zod";
import type { R2Service } from "../../integrations/r2";
import { AppError } from "../../middleware/errorHandler";
import { UserModel, maskPayoutDetails, type UserDocument } from "../../models";
import { assertObjectId } from "../../utils/http";
import { computeCreatorMetrics } from "../collaborations/collaboration.service";

function serializeOwnCreatorProfile(user: UserDocument) {
  const profile = user.creatorProfile;
  const metrics = computeCreatorMetrics(profile);

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    onboardingComplete: user.onboardingComplete,
    creatorProfile: {
      displayName: profile?.displayName ?? user.name,
      tagline: profile?.tagline ?? "",
      bio: profile?.bio ?? "",
      niches: profile?.niches ?? [],
      handles: profile?.handles ?? [],
      audience: profile?.audience ?? {
        topCities: [],
        ageSplit: [],
        genderSplit: []
      },
      portfolio: profile?.portfolio ?? [],
      reliabilityScore: profile?.reliabilityScore ?? 95,
      stats: profile?.stats ?? {
        completed: 0,
        breached: 0,
        onTimeDrafts: 0,
        totalDrafts: 0
      },
      payoutDetails: maskPayoutDetails(profile?.payoutDetails) ?? {
        method: "UPI" as const
      }
    },
    ...metrics
  };
}

export async function getOwnCreatorProfile(userIdRaw: string) {
  const userId = assertObjectId(userIdRaw, "userId");
  const user = await UserModel.findOne({ _id: userId, accountType: "CREATOR" });
  if (!user) {
    throw new AppError(404, "CREATOR_NOT_FOUND", "Creator profile not found");
  }
  return serializeOwnCreatorProfile(user);
}

export async function updateOwnCreatorProfile(
  userIdRaw: string,
  input: z.infer<typeof UpdateCreatorProfileSchema>
) {
  const userId = assertObjectId(userIdRaw, "userId");
  const user = await UserModel.findOne({ _id: userId, accountType: "CREATOR" });
  if (!user) {
    throw new AppError(404, "CREATOR_NOT_FOUND", "Creator profile not found");
  }

  const existing = user.creatorProfile;
  const existingPayout = existing?.payoutDetails;

  let nextPayout = existingPayout ?? { method: "UPI" as const };
  if (input.payoutDetails) {
    const incomingUpi = input.payoutDetails.upiId;
    const preserveExistingUpi =
      incomingUpi !== undefined && incomingUpi.includes("***");
    nextPayout = {
      method: input.payoutDetails.method,
      upiId: preserveExistingUpi
        ? existingPayout?.upiId
        : incomingUpi !== undefined
          ? incomingUpi
          : existingPayout?.upiId,
      accountHolder:
        input.payoutDetails.accountHolder ?? existingPayout?.accountHolder,
      accountLast4:
        input.payoutDetails.accountLast4 ?? existingPayout?.accountLast4,
      ifsc: input.payoutDetails.ifsc ?? existingPayout?.ifsc,
      panMasked: input.payoutDetails.panMasked ?? existingPayout?.panMasked
    };
  }

  user.creatorProfile = {
    displayName: input.displayName,
    tagline: input.tagline,
    bio: input.bio,
    niches: input.niches,
    handles: input.handles ?? existing?.handles ?? [],
    audience: input.audience
      ? {
          topCities: input.audience.topCities.map((l) => l.trim()).filter(Boolean),
          ageSplit: input.audience.ageSplit.map((l) => l.trim()).filter(Boolean),
          genderSplit: input.audience.genderSplit.map((l) => l.trim()).filter(Boolean)
        }
      : existing?.audience ?? { topCities: [], ageSplit: [], genderSplit: [] },
    portfolio: existing?.portfolio ?? [],
    reliabilityScore: existing?.reliabilityScore ?? 95,
    stats: existing?.stats ?? {
      completed: 0,
      breached: 0,
      onTimeDrafts: 0,
      totalDrafts: 0
    },
    payoutDetails: nextPayout
  };
  user.onboardingComplete = true;

  await user.save();
  return serializeOwnCreatorProfile(user);
}

export async function presignPortfolioUploadUrl(params: {
  userIdRaw: string;
  filename: string;
  contentType: "video/mp4" | "image/jpeg" | "image/png";
  r2: R2Service;
}) {
  const safeName = params.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const rand = crypto.randomBytes(4).toString("hex");
  const key = `portfolio/${params.userIdRaw}/${Date.now()}-${rand}-${safeName}`;
  const uploadUrl = await params.r2.presignUpload({
    key,
    contentType: params.contentType,
    expiresInSec: 900
  });
  const downloadUrl = await params.r2.presignDownload({
    key,
    expiresInSec: 3600
  });
  return { uploadUrl, key, downloadUrl };
}

export async function addCreatorPortfolioClip(
  userIdRaw: string,
  input: z.infer<typeof AddPortfolioClipSchema>
) {
  const userId = assertObjectId(userIdRaw, "userId");
  const user = await UserModel.findOneAndUpdate(
    { _id: userId, accountType: "CREATOR" },
    {
      $push: {
        "creatorProfile.portfolio": {
          title: input.title,
          platform: input.platform,
          views: input.views ?? "Tracked Clip",
          ctrLabel: input.ctrLabel ?? "Portfolio",
          videoUrl: input.videoUrl,
          thumbUrl: input.thumbUrl
        }
      }
    },
    { new: true }
  );

  if (!user) {
    throw new AppError(404, "CREATOR_NOT_FOUND", "Creator account not found");
  }
  return serializeOwnCreatorProfile(user);
}
