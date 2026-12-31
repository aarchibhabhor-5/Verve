import { Router } from "express";
import { z } from "zod";
import { INVOICE_STATUSES } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createR2Service, type R2Service } from "../../integrations/r2";
import { AppError } from "../../middleware/errorHandler";
import { createRequireAuth, requireCreator, requireOrgRole } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  generateAndAttachInvoicePdf,
  getInvoicePdfSignedUrl,
  withdrawCreatorInvoice
} from "../settlement/settlement.service";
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

export function createInvoiceRouter(env: AppEnv, r2?: R2Service): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);
  const resolvedR2 = r2 ?? createR2Service(env);

  router.get(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const invoice = await getAuthorizedInvoice(String(req.params.id ?? ""), req.auth!);
      res.status(200).json({ invoice });
    })
  );

  router.get(
    "/:id/pdf",
    requireAuth,
    asyncHandler(async (req, res) => {
      const invoiceId = String(req.params.id ?? "");
      if (String(req.query.download ?? "") === "1" || String(req.query.mode ?? "") === "stream") {
        const invoice = await getAuthorizedInvoice(invoiceId, req.auth!);
        if (invoice.status !== "UNLOCKED" && invoice.status !== "PAID") {
          throw new AppError(
            409,
            "PDF_NOT_AVAILABLE",
            `Invoice PDF is only available once UNLOCKED or PAID (current: ${invoice.status})`
          );
        }
        const { buffer } = await generateAndAttachInvoicePdf({
          invoiceId: invoice._id,
          r2: resolvedR2
        });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="Invoice-${invoice.number}-TDS.pdf"`
        );
        res.status(200).send(buffer);
        return;
      }

      const { signedUrl } = await getInvoicePdfSignedUrl({
        invoiceIdRaw: invoiceId,
        auth: req.auth!,
        r2: resolvedR2
      });
      res.redirect(302, signedUrl);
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

export function createCreatorPayoutsRouter(env: AppEnv): Router {
  const router = Router();
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);

  router.post(
    "/:invoiceId/withdraw",
    requireAuth,
    requireCreator,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const result = await withdrawCreatorInvoice(
        String(req.params.invoiceId ?? ""),
        req.auth!
      );
      res.status(200).json(result);
    })
  );

  return router;
}
