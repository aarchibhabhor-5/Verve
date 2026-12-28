import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import type { ApiErrorEnvelope } from "@verve/shared";
import { logger } from "../config/logger";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** Handles unknown API routes with a standard error envelope. */
export function notFoundHandler(req: Request, res: Response): void {
  const body: ApiErrorEnvelope = {
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.originalUrl} does not exist`
    }
  };
  res.status(404).json(body);
}

function isZodErrorLike(err: unknown): err is ZodError {
  return (
    err instanceof ZodError ||
    (err instanceof Error &&
      err.name === "ZodError" &&
      Array.isArray((err as Partial<ZodError>).issues))
  );
}

/** Central Express error formatter matching PRD `{ error: { code, message, details? } }`. */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    const body: ApiErrorEnvelope = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {})
      }
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (isZodErrorLike(err)) {
    const body: ApiErrorEnvelope = {
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message
        }))
      }
    };
    res.status(400).json(body);
    return;
  }

  logger.error({ err, correlationId: req.correlationId }, "Unhandled server error");

  const body: ApiErrorEnvelope = {
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected internal error occurred"
    }
  };
  res.status(500).json(body);
}
