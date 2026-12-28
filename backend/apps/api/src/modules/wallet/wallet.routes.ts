import { Router } from "express";
import { z } from "zod";
import { WALLET_TX_TYPES, WalletDepositSchema } from "@verve/shared";
import type { AppEnv } from "../../config/env";
import { createRequireAuth, requireOrgRole } from "../../middleware/auth";
import { createWriteRateLimiter } from "../../middleware/rateLimit";
import { asyncHandler, parseBody } from "../../utils/http";
import {
  depositFunds,
  formatWalletSummary,
  listWalletTransactions
} from "./wallet.service";

const TransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(WALLET_TX_TYPES).optional()
});

export function createOrgWalletRouter(env: AppEnv): Router {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(env);
  const writeLimiter = createWriteRateLimiter(env);
  const financeGuard = requireOrgRole(["OWNER", "FINANCE_REVIEWER"]);

  router.get(
    "/",
    requireAuth,
    ...financeGuard,
    asyncHandler(async (req, res) => {
      res.status(200).json({ wallet: formatWalletSummary(req.org!) });
    })
  );

  router.post(
    "/deposit",
    requireAuth,
    ...financeGuard,
    writeLimiter,
    asyncHandler(async (req, res) => {
      const payload = parseBody(WalletDepositSchema, req.body);
      const result = await depositFunds({
        orgId: req.org!._id,
        amountPaise: payload.amountPaise
      });

      res.status(201).json({
        transaction: result.transaction,
        wallet: formatWalletSummary(result.organization)
      });
    })
  );

  router.get(
    "/transactions",
    requireAuth,
    ...financeGuard,
    asyncHandler(async (req, res) => {
      const query = parseBody(TransactionsQuerySchema, req.query);
      const result = await listWalletTransactions({
        orgId: req.org!._id,
        page: query.page,
        limit: query.limit,
        type: query.type
      });

      res.status(200).json(result);
    })
  );

  return router;
}
