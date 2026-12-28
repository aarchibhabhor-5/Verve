import { Router } from "express";
import { z } from "zod";
import { INVOICE_STATUSES } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createRequireAuth, requireOrgRole } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import { getAuthorizedInvoice, listOrgInvoices, markInvoicePaid } from "./invoice.service";

const InvoicesQuerySchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export function createOrgInvoicesRouter(env: AppEnv): Router {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(env);

  router.get(
    "/",
    requireAuth,
    ...requireOrgRole(["OWNER", "FINANCE_REVIEWER"]),
    asyncHandler(async (req, res) => {
      const query = parseBody(InvoicesQuerySchema, req.query);
      const result = await listOrgInvoices({
        orgId: req.org!._id,
        status: query.status,
        page: query.page,
        limit: query.limit
      });

      res.status(200).json(result);
    })
  );

  return router;
}

export function createInvoiceRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.get(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const invoice = await getAuthorizedInvoice(String(req.params.id ?? ""), req.auth!);
      res.status(200).json({ invoice });
    })
  );

  router.post(
    "/:id/mark-paid",
    requireAuth,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await markInvoicePaid(String(req.params.id ?? ""), req.auth!);
      res.status(200).json(result);
    })
  );

  return router;
}
