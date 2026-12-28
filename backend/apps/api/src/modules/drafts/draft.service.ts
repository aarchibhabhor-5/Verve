import { Types } from "mongoose";
import type { DraftCommentCreateSchema, DraftCommentUpdateSchema } from "@verve/shared";
import type { z } from "zod";
import type { AppEnv } from "../../config/env";
import type { R2Service } from "../../integrations/r2";
import type { AuthenticatedContext } from "../../middleware/auth";
import { AppError } from "../../middleware/errorHandler";
import {
  CampaignModel,
  CollaborationModel,
  OrganizationModel,
  UserModel,
  type CollaborationDocument,
  type DraftCommentSubdoc,
  type DraftVersionSubdoc
} from "../../models";
import type { MediaQueueDispatcher } from "../../queues/media.queue";
import { assertObjectId } from "../../utils/http";
import {
  assertBrandCollaborationAccess,
  serializeCollaborationBase,
  transitionCollaboration
} from "../collaborations/collaboration.service";

function sanitizeDraftFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
}

function sortCommentsAscending(comments: DraftCommentSubdoc[]) {
  return [...comments]
    .sort((a, b) => {
      if (a.timestampSec !== b.timestampSec) {
        return a.timestampSec - b.timestampSec;
      }
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    })
    .map((c) => ({
      id: c._id.toString(),
      timestampSec: c.timestampSec,
      authorId: c.authorId.toString(),
      authorName: c.authorName,
      authorRole: c.authorRole,
      text: c.text,
      resolved: c.resolved,
      createdAt: c.createdAt
    }));
}

function parsePositiveVersion(versionRaw: string): number {
  const parsed = Number(versionRaw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(400, "INVALID_VERSION", "Draft version must be a positive integer");
  }
  return parsed;
}

function getLatestVersionNumber(collab: CollaborationDocument): number {
  return collab.drafts.reduce((max, d) => Math.max(max, d.version), 0);
}

function requireDraftVersion(
  collab: CollaborationDocument,
  version: number
): DraftVersionSubdoc {
  const draft = collab.drafts.find((d) => d.version === version);
  if (!draft) {
    throw new AppError(404, "DRAFT_NOT_FOUND", `Draft version v${version} not found`);
  }
  return draft;
}

async function assertCreatorOwnership(
  collabIdRaw: string,
  auth: AuthenticatedContext
): Promise<CollaborationDocument> {
  if (auth.accountType !== "CREATOR") {
    throw new AppError(403, "FORBIDDEN", "Creator account access required");
  }
  const collabId = assertObjectId(collabIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }
  if (collab.creatorId.toString() !== auth.userId) {
    throw new AppError(403, "FORBIDDEN", "You do not own this collaboration");
  }
  return collab;
}

async function assertViewerAccess(
  collabIdRaw: string,
  auth: AuthenticatedContext
): Promise<CollaborationDocument> {
  const collabId = assertObjectId(collabIdRaw, "collaborationId");
  const collab = await CollaborationModel.findById(collabId);
  if (!collab) {
    throw new AppError(404, "COLLABORATION_NOT_FOUND", "Collaboration not found");
  }

  if (auth.accountType === "CREATOR") {
    if (collab.creatorId.toString() !== auth.userId) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this collaboration");
    }
    return collab;
  }

  const org = await OrganizationModel.findById(collab.orgId);
  const member = org?.members.find((m) => m.userId.toString() === auth.userId);
  if (!member) {
    throw new AppError(403, "FORBIDDEN", "You do not belong to this collaboration organization");
  }
  return collab;
}

export async function requestDraftUploadUrl(params: {
  collabIdRaw: string;
  auth: AuthenticatedContext;
  filename: string;
  contentType: "video/mp4";
  sizeBytes: number;
  env: AppEnv;
  r2: R2Service;
}) {
  const collab = await assertCreatorOwnership(params.collabIdRaw, params.auth);

  if (!/\.mp4$/i.test(params.filename)) {
    throw new AppError(400, "INVALID_FILE_TYPE", "Only .mp4 draft videos are supported");
  }

  const maxBytes = params.env.MAX_UPLOAD_MB * 1024 * 1024;
  if (params.sizeBytes > maxBytes) {
    throw new AppError(
      400,
      "FILE_TOO_LARGE",
      `Draft upload exceeds maximum limit of ${params.env.MAX_UPLOAD_MB} MB`
    );
  }

  if (collab.status !== "ACCEPTED" && collab.status !== "CHANGES_REQUESTED") {
    throw new AppError(
      409,
      "INVALID_COLLABORATION_STATE",
      `Cannot upload draft when collaboration is in status ${collab.status}`
    );
  }

  const version = getLatestVersionNumber(collab) + 1;
  const safeName = sanitizeDraftFilename(params.filename);
  const rawKey = `drafts/${collab._id.toString()}/v${version}-${Date.now()}-${safeName}`;
  const uploadUrl = await params.r2.presignUpload({
    key: rawKey,
    contentType: params.contentType,
    expiresInSec: 900
  });

  await CollaborationModel.updateOne(
    { _id: collab._id },
    {
      $push: {
        drafts: {
          version,
          rawKey,
          processingStatus: "PENDING",
          uploadedAt: new Date(),
          decision: "PENDING",
          comments: []
        }
      }
    }
  );

  return {
    version,
    uploadUrl,
    key: rawKey
  };
}

export async function completeDraftUpload(params: {
  collabIdRaw: string;
  versionRaw: string;
  auth: AuthenticatedContext;
  env: AppEnv;
  r2: R2Service;
  mediaQueue: MediaQueueDispatcher;
  correlationId?: string;
}) {
  const collab = await assertCreatorOwnership(params.collabIdRaw, params.auth);
  const version = parsePositiveVersion(params.versionRaw);

  if (collab.status !== "ACCEPTED" && collab.status !== "CHANGES_REQUESTED") {
    throw new AppError(
      409,
      "INVALID_COLLABORATION_STATE",
      `Cannot finalize draft when collaboration is in status ${collab.status}`
    );
  }

  const draft = requireDraftVersion(collab, version);
  if (draft.processingStatus !== "PENDING" && draft.processingStatus !== "FAILED") {
    throw new AppError(
      409,
      "DRAFT_ALREADY_SUBMITTED",
      `Draft v${version} is already ${draft.processingStatus}`
    );
  }

  const head = await params.r2.headObject(draft.rawKey);
  if (!head.exists) {
    throw new AppError(
      400,
      "DRAFT_UPLOAD_NOT_FOUND",
      "Uploaded video object was not found in R2 storage; upload via the presigned URL first"
    );
  }

  const maxBytes = params.env.MAX_UPLOAD_MB * 1024 * 1024;
  if (head.contentLength !== undefined && head.contentLength > maxBytes) {
    throw new AppError(
      400,
      "FILE_TOO_LARGE",
      `Uploaded file exceeds maximum size of ${params.env.MAX_UPLOAD_MB} MB`
    );
  }

  const prevStatus = draft.processingStatus;
  const marked = await CollaborationModel.findOneAndUpdate(
    {
      _id: collab._id,
      "drafts.version": version,
      "drafts.processingStatus": { $in: ["PENDING", "FAILED"] }
    },
    { $set: { "drafts.$.processingStatus": "PROCESSING" } },
    { new: true }
  );

  if (!marked) {
    throw new AppError(
      409,
      "DRAFT_ALREADY_SUBMITTED",
      `Draft v${version} processing state changed concurrently`
    );
  }

  try {
    const { jobId } = await params.mediaQueue.enqueueTranscode({
      collaborationId: collab._id.toString(),
      version,
      rawKey: draft.rawKey,
      correlationId: params.correlationId
    });

    return {
      version,
      processingStatus: "PROCESSING" as const,
      jobId
    };
  } catch (err) {
    await CollaborationModel.updateOne(
      { _id: collab._id, "drafts.version": version },
      { $set: { "drafts.$.processingStatus": prevStatus } }
    ).catch(() => undefined);
    throw err;
  }
}

async function resolvePlaybackUrl(keyOrUrl: string | undefined, r2: R2Service): Promise<string | undefined> {
  if (!keyOrUrl) return undefined;
  if (/^https?:\/\//i.test(keyOrUrl)) return keyOrUrl;
  return r2.presignDownload({ key: keyOrUrl, expiresInSec: 3600 });
}

export async function getDraftDetail(params: {
  collabIdRaw: string;
  versionRaw: string;
  auth: AuthenticatedContext;
  r2: R2Service;
  unresolvedOnly?: boolean;
}) {
  const collab = await assertViewerAccess(params.collabIdRaw, params.auth);
  const version = parsePositiveVersion(params.versionRaw);
  const draft = requireDraftVersion(collab, version);

  const [previewUrl, thumbUrl] = await Promise.all([
    draft.processingStatus === "READY"
      ? resolvePlaybackUrl(draft.previewUrl, params.r2)
      : Promise.resolve(undefined),
    draft.processingStatus === "READY"
      ? resolvePlaybackUrl(draft.thumbUrl, params.r2)
      : Promise.resolve(undefined)
  ]);

  let comments = sortCommentsAscending(draft.comments);
  if (params.unresolvedOnly) {
    comments = comments.filter((c) => !c.resolved);
  }

  const latestVersion = getLatestVersionNumber(collab);
  return {
    draft: {
      version: draft.version,
      processingStatus: draft.processingStatus,
      durationSec: draft.durationSec,
      fps: draft.fps,
      uploadedAt: draft.uploadedAt,
      decision: draft.decision,
      decidedAt: draft.decidedAt,
      decidedBy: draft.decidedBy ? draft.decidedBy.toString() : null,
      previewUrl,
      thumbUrl,
      comments
    },
    collaborationStatus: collab.status,
    latestVersion,
    isLatestVersion: version === latestVersion,
    totalVersions: collab.drafts.length
  };
}

export async function addDraftComment(params: {
  collabIdRaw: string;
  versionRaw: string;
  auth: AuthenticatedContext;
  input: z.infer<typeof DraftCommentCreateSchema>;
}) {
  const { collaboration, orgRole } = await assertBrandCollaborationAccess(
    params.collabIdRaw,
    params.auth,
    ["OWNER", "CAMPAIGN_MANAGER"]
  );
  const version = parsePositiveVersion(params.versionRaw);
  const draft = requireDraftVersion(collaboration, version);

  const latestVersion = getLatestVersionNumber(collaboration);
  if (version !== latestVersion || draft.decision !== "PENDING") {
    throw new AppError(
      409,
      "DRAFT_VERSION_LOCKED",
      `Draft v${version} is locked and read-only`
    );
  }

  const author = await UserModel.findById(params.auth.userId).select("name");
  const commentId = new Types.ObjectId();
  const commentDoc: DraftCommentSubdoc = {
    _id: commentId,
    timestampSec: params.input.timestampSec,
    authorId: new Types.ObjectId(params.auth.userId),
    authorName: author?.name ?? "Brand Reviewer",
    authorRole: orgRole,
    text: params.input.text,
    resolved: false,
    createdAt: new Date()
  };

  const updated = await CollaborationModel.findOneAndUpdate(
    { _id: collaboration._id, "drafts.version": version },
    { $push: { "drafts.$.comments": commentDoc } },
    { new: true }
  );
  const updatedDraft = updated ? requireDraftVersion(updated, version) : draft;
  const sorted = sortCommentsAscending(updatedDraft.comments);
  const savedComment = sorted.find((c) => c.id === commentId.toString()) ?? {
    id: commentId.toString(),
    timestampSec: commentDoc.timestampSec,
    authorId: commentDoc.authorId.toString(),
    authorName: commentDoc.authorName,
    authorRole: commentDoc.authorRole,
    text: commentDoc.text,
    resolved: commentDoc.resolved,
    createdAt: commentDoc.createdAt
  };

  return { comment: savedComment, comments: sorted };
}

export async function updateDraftComment(params: {
  collabIdRaw: string;
  versionRaw: string;
  commentIdRaw: string;
  auth: AuthenticatedContext;
  input: z.infer<typeof DraftCommentUpdateSchema>;
}) {
  const { collaboration } = await assertBrandCollaborationAccess(
    params.collabIdRaw,
    params.auth,
    ["OWNER", "CAMPAIGN_MANAGER"]
  );
  const version = parsePositiveVersion(params.versionRaw);
  const commentId = assertObjectId(params.commentIdRaw, "commentId");
  const draft = requireDraftVersion(collaboration, version);

  if (version !== getLatestVersionNumber(collaboration)) {
    throw new AppError(
      409,
      "DRAFT_VERSION_LOCKED",
      `Older draft v${version} is locked and read-only`
    );
  }

  const targetComment = draft.comments.find((c) => c._id.toString() === commentId.toString());
  if (!targetComment) {
    throw new AppError(404, "COMMENT_NOT_FOUND", "Timeline comment not found");
  }

  if (params.input.text !== undefined) {
    targetComment.text = params.input.text;
  }
  if (params.input.resolved !== undefined) {
    targetComment.resolved = params.input.resolved;
  }

  await collaboration.save();
  const sorted = sortCommentsAscending(draft.comments);
  const updatedComment = sorted.find((c) => c.id === commentId.toString());
  return { comment: updatedComment, comments: sorted };
}

export async function deleteDraftComment(params: {
  collabIdRaw: string;
  versionRaw: string;
  commentIdRaw: string;
  auth: AuthenticatedContext;
}) {
  const { collaboration } = await assertBrandCollaborationAccess(
    params.collabIdRaw,
    params.auth,
    ["OWNER", "CAMPAIGN_MANAGER"]
  );
  const version = parsePositiveVersion(params.versionRaw);
  const commentId = assertObjectId(params.commentIdRaw, "commentId");
  const draft = requireDraftVersion(collaboration, version);

  if (version !== getLatestVersionNumber(collaboration)) {
    throw new AppError(
      409,
      "DRAFT_VERSION_LOCKED",
      `Older draft v${version} is locked and read-only`
    );
  }

  const exists = draft.comments.some((c) => c._id.toString() === commentId.toString());
  if (!exists) {
    throw new AppError(404, "COMMENT_NOT_FOUND", "Timeline comment not found");
  }

  const updated = await CollaborationModel.findOneAndUpdate(
    { _id: collaboration._id, "drafts.version": version },
    { $pull: { "drafts.$.comments": { _id: commentId } } },
    { new: true }
  );
  const updatedDraft = updated ? requireDraftVersion(updated, version) : draft;
  return {
    deleted: true,
    commentId: commentId.toString(),
    comments: sortCommentsAscending(updatedDraft.comments)
  };
}

async function decideLatestDraft(params: {
  collabIdRaw: string;
  versionRaw: string;
  auth: AuthenticatedContext;
  mode: "REQUEST_CHANGES" | "APPROVE";
}) {
  const { collaboration } = await assertBrandCollaborationAccess(
    params.collabIdRaw,
    params.auth,
    ["OWNER", "CAMPAIGN_MANAGER"]
  );
  const version = parsePositiveVersion(params.versionRaw);
  const draft = requireDraftVersion(collaboration, version);

  const latestVersion = getLatestVersionNumber(collaboration);
  if (version !== latestVersion) {
    throw new AppError(
      409,
      "DRAFT_VERSION_LOCKED",
      `Draft v${version} is no longer the latest version (v${latestVersion} exists)`
    );
  }

  if (draft.processingStatus !== "READY") {
    throw new AppError(
      409,
      "DRAFT_NOT_READY",
      `Draft v${version} must finish transcoding before review decision (current: ${draft.processingStatus})`
    );
  }

  if (params.mode === "REQUEST_CHANGES" && draft.comments.length < 1) {
    throw new AppError(
      400,
      "COMMENTS_REQUIRED",
      "At least one timestamped comment is required before requesting changes"
    );
  }

  const campaign = await CampaignModel.findById(collaboration.campaignId).select("title");
  const campaignTitle = campaign?.title ?? "Campaign";
  const now = new Date();
  const actorObjId = assertObjectId(params.auth.userId, "userId");
  const collabLink = `/creator/collaborations/${collaboration._id.toString()}`;

  const isChanges = params.mode === "REQUEST_CHANGES";
  const toStatus = isChanges ? "CHANGES_REQUESTED" : "APPROVED_TO_POST";
  const draftDecision = isChanges ? "CHANGES_REQUESTED" : "APPROVED";

  const { collaboration: updated } = await transitionCollaboration({
    collaborationId: collaboration._id,
    toStatus,
    expectedFromStatus: "DRAFT_SUBMITTED",
    actorId: actorObjId,
    detail: isChanges
      ? `Brand requested changes on draft v${version} (${draft.comments.length} comment(s))`
      : `Brand approved draft v${version} to post`,
    filter: { "drafts.version": version },
    set: {
      "drafts.$.decision": draftDecision,
      "drafts.$.decidedAt": now,
      "drafts.$.decidedBy": actorObjId
    },
    notifications: [
      {
        userId: collaboration.creatorId,
        orgId: collaboration.orgId,
        type: isChanges ? "revision" : "draft",
        title: isChanges
          ? `Revisions · ${campaignTitle}`
          : `Approved · ${campaignTitle}`,
        body: isChanges
          ? `${draft.comments.length} timeline pin(s) on Draft v${version}. Upload v${version + 1}.`
          : `Draft v${version} approved! Post live and submit URL in Studio.`,
        actionLabel: isChanges ? "Open Studio" : "Submit Live URL",
        link: collabLink
      }
    ]
  });

  return {
    collaboration: serializeCollaborationBase(updated),
    version,
    decision: draftDecision
  };
}

export async function requestChangesOnDraft(params: {
  collabIdRaw: string;
  versionRaw: string;
  auth: AuthenticatedContext;
}) {
  return decideLatestDraft({ ...params, mode: "REQUEST_CHANGES" });
}

export async function approveDraft(params: {
  collabIdRaw: string;
  versionRaw: string;
  auth: AuthenticatedContext;
}) {
  return decideLatestDraft({ ...params, mode: "APPROVE" });
}
