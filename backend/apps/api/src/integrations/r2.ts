import crypto from "crypto";
import fs from "fs";
import path from "path";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { AppEnv } from "../config/env";
import { AppError } from "../middleware/errorHandler";

export interface PresignedPutResult {
  uploadUrl: string;
  key: string;
  publicUrl: string;
}

export interface R2Service {
  presignCoverUpload(params: {
    orgId: string;
    filename: string;
    contentType: "image/jpeg" | "image/png";
  }): Promise<PresignedPutResult>;
  presignUpload(params: {
    key: string;
    contentType: string;
    expiresInSec?: number;
  }): Promise<string>;
  presignDownload(params: { key: string; expiresInSec?: number }): Promise<string>;
  headObject(key: string): Promise<{ exists: boolean; contentLength?: number; contentType?: string }>;
  downloadToFile(key: string, destPath: string): Promise<void>;
  uploadFile(key: string, filePath: string, contentType: string): Promise<void>;
  deleteObject(key: string): Promise<void>;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
}

/** Creates an S3-compatible Cloudflare R2 client wrapper for uploads, playback, and cover assets. */
export function createR2Service(env: AppEnv): R2Service {
  const hasRealCreds = Boolean(
    env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY
  );

  if (env.NODE_ENV === "production" && !hasRealCreds) {
    throw new AppError(503, "R2_NOT_CONFIGURED", "Cloudflare R2 credentials are required in production");
  }

  const endpoint = env.R2_ACCOUNT_ID
    ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
    : "https://demo-local.r2.cloudflarestorage.com";

  const client = new S3Client({
    region: "auto",
    endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID || "demo-access-key",
      secretAccessKey: env.R2_SECRET_ACCESS_KEY || "demo-secret-key"
    }
  });

  const presignUpload = async (params: {
    key: string;
    contentType: string;
    expiresInSec?: number;
  }): Promise<string> => {
    const command = new PutObjectCommand({
      Bucket: env.R2_BUCKET,
      Key: params.key,
      ContentType: params.contentType
    });
    return getSignedUrl(client, command, { expiresIn: params.expiresInSec ?? 900 });
  };

  const presignDownload = async (params: {
    key: string;
    expiresInSec?: number;
  }): Promise<string> => {
    const command = new GetObjectCommand({
      Bucket: env.R2_BUCKET,
      Key: params.key
    });
    return getSignedUrl(client, command, { expiresIn: params.expiresInSec ?? 3600 });
  };

  const presignCoverUpload = async (params: {
    orgId: string;
    filename: string;
    contentType: "image/jpeg" | "image/png";
  }): Promise<PresignedPutResult> => {
    const safeName = sanitizeFilename(params.filename);
    const uniqueSuffix = crypto.randomBytes(4).toString("hex");
    const key = `covers/${params.orgId}/${Date.now()}-${uniqueSuffix}-${safeName}`;
    const uploadUrl = await presignUpload({
      key,
      contentType: params.contentType,
      expiresInSec: 900
    });
    const publicUrl = `${endpoint}/${env.R2_BUCKET}/${key}`;
    return { uploadUrl, key, publicUrl };
  };

  const headObject = async (key: string) => {
    if (!hasRealCreds) {
      return { exists: true, contentLength: 1024 };
    }
    try {
      const res = await client.send(
        new HeadObjectCommand({
          Bucket: env.R2_BUCKET,
          Key: key
        })
      );
      return {
        exists: true,
        contentLength: res.ContentLength,
        contentType: res.ContentType
      };
    } catch {
      return { exists: false };
    }
  };

  const downloadToFile = async (key: string, destPath: string) => {
    if (!hasRealCreds) {
      throw new AppError(
        503,
        "R2_NOT_CONFIGURED",
        "Cloudflare R2 credentials are required to download media objects"
      );
    }
    await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
    const res = await client.send(
      new GetObjectCommand({
        Bucket: env.R2_BUCKET,
        Key: key
      })
    );
    if (!res.Body) {
      throw new AppError(404, "R2_OBJECT_EMPTY", `Object ${key} returned empty body`);
    }
    const readable = res.Body as Readable;
    await pipeline(readable, fs.createWriteStream(destPath));
  };

  const uploadFile = async (key: string, filePath: string, contentType: string) => {
    if (!hasRealCreds) return;
    await client.send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET,
        Key: key,
        Body: fs.createReadStream(filePath),
        ContentType: contentType
      })
    );
  };

  const deleteObject = async (key: string) => {
    if (!hasRealCreds) return;
    await client.send(
      new DeleteObjectCommand({
        Bucket: env.R2_BUCKET,
        Key: key
      })
    );
  };

  return {
    presignCoverUpload,
    presignUpload,
    presignDownload,
    headObject,
    downloadToFile,
    uploadFile,
    deleteObject
  };
}
