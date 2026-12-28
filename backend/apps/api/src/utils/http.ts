import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodTypeAny, output as ZodOutput } from "zod";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler";

/** Wraps async Express route handlers so promise rejections reach errorHandler cleanly. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** Parses input against a Zod schema, throwing AppError(400, VALIDATION_ERROR) if invalid. */
export function parseBody<T extends ZodTypeAny>(schema: T, raw: unknown): ZodOutput<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Request validation failed",
      result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    );
  }
  return result.data;
}

/** Validates a MongoDB ObjectId string parameter, throwing 400 INVALID_ID if malformed. */
export function assertObjectId(id: string | undefined, label = "id"): Types.ObjectId {
  if (!id || !Types.ObjectId.isValid(id)) {
    throw new AppError(400, "INVALID_ID", `Invalid ${label}`);
  }
  return new Types.ObjectId(id);
}
