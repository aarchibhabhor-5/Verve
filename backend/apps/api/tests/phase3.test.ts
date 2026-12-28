import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import {
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  WalletTransactionModel,
  syncAllModelIndexes
} from "../src/models";
import {
  depositFunds,
  lockEscrow,
  refundEscrow,
  releaseSettlementEscrow
} from "../src/modules/wallet/wallet.service";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "http://localhost:4000",
  JWT_SECRET: "phase3-wallet-secret-at-least-16-chars",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase3_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379"
});

describe("Phase 3 Transactional Wallet, Escrow Ledger & Invoices", () => {
  const app = createApp({ env: TEST_ENV });

  beforeAll(async () => {
    await mongoose.connect(TEST_ENV.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  it("Step 3.1: enforces non-negative escrow invariants, concurrent lock safety, settlement excess return, refund, and rollback", async () => {
    const org = await OrganizationModel.create({
      name: "Escrow Invariants Co.",
      slug: "escrow-invariants-co",
      walletBalance: 0,
      lockedBalance: 0
    });
    const collab1 = new mongoose.Types.ObjectId();
    const collab2 = new mongoose.Types.ObjectId();
    const inv1 = new mongoose.Types.ObjectId();

    // Deposit ₹20,000 (2,000,000 paise)
    const dep = await depositFunds({ orgId: org._id, amountPaise: 2_000_000 });
    expect(dep.organization.walletBalance).toBe(2_000_000);
    expect(dep.transaction.type).toBe("DEPOSIT");

    // Concurrent lock of ₹15,000 twice against ₹20,000 available -> only 1 succeeds, balance never negative
    const results = await Promise.allSettled([
      lockEscrow({ orgId: org._id, lockPaise: 1_500_000, collaborationId: collab1, invoiceId: inv1 }),
      lockEscrow({ orgId: org._id, lockPaise: 1_500_000, collaborationId: collab2 })
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const midOrg = await OrganizationModel.findById(org._id);
    expect(midOrg?.walletBalance).toBe(500_000);
    expect(midOrg?.lockedBalance).toBe(1_500_000);

    // Simulate failure writing WalletTransaction -> must roll back balance mutation cleanly
    const spy = vi
      .spyOn(WalletTransactionModel, "create")
      .mockRejectedValueOnce(new Error("Simulated disk error"));

    await expect(
      lockEscrow({ orgId: org._id, lockPaise: 500_000, collaborationId: collab2 })
    ).rejects.toThrow("Simulated disk error");
    spy.mockRestore();

    const afterRollbackOrg = await OrganizationModel.findById(org._id);
    expect(afterRollbackOrg?.walletBalance).toBe(500_000);
    expect(afterRollbackOrg?.lockedBalance).toBe(1_500_000);

    // Settle ₹12,000 out of ₹15,000 locked -> ₹3,000 excess returns to walletBalance
    const released = await releaseSettlementEscrow({
      orgId: org._id,
      lockPaise: 1_500_000,
      totalPayablePaise: 1_200_000,
      collaborationId: collab1,
      invoiceId: inv1
    });
    expect(released.organization.lockedBalance).toBe(0);
    expect(released.organization.walletBalance).toBe(800_000);
    expect(released.transaction.type).toBe("ESCROW_RELEASE");
    expect(released.transaction.amount).toBe(300_000);

    // Lock ₹5,000 and refund on breach -> returns full ₹5,000 to walletBalance
    await lockEscrow({ orgId: org._id, lockPaise: 500_000, collaborationId: collab2 });
    const refunded = await refundEscrow({
      orgId: org._id,
      lockPaise: 500_000,
      collaborationId: collab2
    });
    expect(refunded.organization.lockedBalance).toBe(0);
    expect(refunded.organization.walletBalance).toBe(800_000);
    expect(refunded.transaction.type).toBe("REFUND");
  });

  it("Step 3.2 & 3.3: serves wallet deposit/ledger & invoice mark-paid with strict FINANCE_REVIEWER/OWNER RBAC", async () => {
    const ownerAgent = request.agent(app);
    const ownerReg = await ownerAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Arun Owner",
      email: "arun.wallet@brand.co",
      password: "Password@123",
      orgName: "WalletTest Brand"
    });
    const orgId = ownerReg.body.organization._id as string;

    // Invite Finance Reviewer & Campaign Manager
    const finInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "finance@brand.co",
      role: "FINANCE_REVIEWER"
    });
    const finAgent = request.agent(app);
    await finAgent
      .post(`/api/v1/invites/${finInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Kavya Finance", password: "Password@123" });

    const mgrInv = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "mgr.wallet@brand.co",
      role: "CAMPAIGN_MANAGER"
    });
    const mgrAgent = request.agent(app);
    await mgrAgent
      .post(`/api/v1/invites/${mgrInv.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Riya Mgr", password: "Password@123" });

    // Create two Creators
    const creatorAgent = request.agent(app);
    const creatorRes = await creatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Aarchi Creator",
      email: "aarchi.wallet@creators.in",
      password: "Password@123",
      handle: "@aarchiwallet",
      primaryNiche: "Skincare"
    });
    const creatorId = creatorRes.body.user._id as string;

    const otherCreatorAgent = request.agent(app);
    await otherCreatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Other Creator",
      email: "other.wallet@creators.in",
      password: "Password@123",
      handle: "@othercreator",
      primaryNiche: "Tech"
    });

    // CAMPAIGN_MANAGER blocked (403) on wallet get/deposit/transactions and invoices
    expect((await mgrAgent.get(`/api/v1/orgs/${orgId}/wallet`)).status).toBe(403);
    expect(
      (
        await mgrAgent
          .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
          .send({ amountPaise: 5_000_000 })
      ).status
    ).toBe(403);
    expect((await mgrAgent.get(`/api/v1/orgs/${orgId}/wallet/transactions`)).status).toBe(403);
    expect((await mgrAgent.get(`/api/v1/orgs/${orgId}/invoices`)).status).toBe(403);

    // FINANCE_REVIEWER can deposit ₹50,000 (5,000,000 paise) and read wallet/transactions
    const depositRes = await finAgent
      .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
      .send({ amountPaise: 5_000_000 });
    expect(depositRes.status).toBe(201);
    expect(depositRes.body.wallet.availableBalancePaise).toBe(5_000_000);
    expect(depositRes.body.wallet.totalReservePaise).toBe(5_000_000);

    // Below minimum deposit rejected (400)
    expect(
      (
        await finAgent
          .post(`/api/v1/orgs/${orgId}/wallet/deposit`)
          .send({ amountPaise: 50_000 })
      ).status
    ).toBe(400);

    const walletRes = await ownerAgent.get(`/api/v1/orgs/${orgId}/wallet`);
    expect(walletRes.status).toBe(200);
    expect(walletRes.body.wallet.walletBalancePaise).toBe(5_000_000);

    const txRes = await finAgent.get(`/api/v1/orgs/${orgId}/wallet/transactions?page=1&limit=10`);
    expect(txRes.status).toBe(200);
    expect(txRes.body.items).toHaveLength(1);
    expect(txRes.body.items[0].type).toBe("DEPOSIT");

    // Seed LOCKED, UNLOCKED, and VOID invoices to verify status filtering + mark-paid guards
    const orgObjId = new mongoose.Types.ObjectId(orgId);
    const creatorObjId = new mongoose.Types.ObjectId(creatorId);

    const unlockedInv = await InvoiceModel.create({
      collaborationId: new mongoose.Types.ObjectId(),
      orgId: orgObjId,
      creatorId: creatorObjId,
      number: "CF-2026-3001",
      baseAmount: 6_000_000,
      clickBonusAmount: 0,
      totalAmount: 6_000_000,
      tdsRate: 0.1,
      tdsAmount: 600_000,
      netAmount: 5_400_000,
      status: "UNLOCKED"
    });

    const lockedInv = await InvoiceModel.create({
      collaborationId: new mongoose.Types.ObjectId(),
      orgId: orgObjId,
      creatorId: creatorObjId,
      number: "CF-2026-3002",
      baseAmount: 2_000_000,
      clickBonusAmount: 0,
      totalAmount: 2_000_000,
      tdsRate: 0.1,
      tdsAmount: 200_000,
      netAmount: 1_800_000,
      status: "LOCKED"
    });

    const listRes = await finAgent.get(`/api/v1/orgs/${orgId}/invoices?status=UNLOCKED`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].number).toBe("CF-2026-3001");

    // Target creator can read own invoice; another creator gets 403; CAMPAIGN_MANAGER gets 403
    expect((await creatorAgent.get(`/api/v1/invoices/${unlockedInv._id}`)).status).toBe(200);
    expect((await otherCreatorAgent.get(`/api/v1/invoices/${unlockedInv._id}`)).status).toBe(403);
    expect((await mgrAgent.get(`/api/v1/invoices/${unlockedInv._id}`)).status).toBe(403);

    // Marking LOCKED invoice PAID -> 409 INVALID_INVOICE_STATE
    expect((await finAgent.post(`/api/v1/invoices/${lockedInv._id}/mark-paid`)).status).toBe(409);

    // CAMPAIGN_MANAGER & CREATOR blocked from marking paid (403)
    expect((await mgrAgent.post(`/api/v1/invoices/${unlockedInv._id}/mark-paid`)).status).toBe(403);
    expect((await creatorAgent.post(`/api/v1/invoices/${unlockedInv._id}/mark-paid`)).status).toBe(403);

    // FINANCE_REVIEWER marks UNLOCKED invoice PAID -> 200, writes PAYOUT tx & Creator notification
    const payRes = await finAgent.post(`/api/v1/invoices/${unlockedInv._id}/mark-paid`);
    expect(payRes.status).toBe(200);
    expect(payRes.body.invoice.status).toBe("PAID");
    expect(payRes.body.invoice.paidAt).toBeTruthy();
    expect(payRes.body.transaction.type).toBe("PAYOUT");
    expect(payRes.body.transaction.reference).toBe("PAY-CF-2026-3001");

    // Double mark-paid fails with 409
    expect((await ownerAgent.post(`/api/v1/invoices/${unlockedInv._id}/mark-paid`)).status).toBe(409);

    // Creator notification persisted cleanly
    const notif = await NotificationModel.findOne({ userId: creatorObjId, type: "payout" });
    expect(notif).toBeTruthy();
    expect(notif?.title).toContain("CF-2026-3001");
  });
});
