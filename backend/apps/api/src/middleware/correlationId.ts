import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";

declare global {
  namespace Express {
    interface Request {
      correlationId?: string;
    }
  }
}

/** Ensures every request carries an X-Request-Id header and correlationId property. */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const headerVal = req.headers["x-request-id"];
  const requestId =
    typeof headerVal === "string" && headerVal.trim().length > 0 ? headerVal.trim() : randomUUID();

  req.correlationId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
