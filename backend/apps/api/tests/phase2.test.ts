import cookieParser from "cookie-parser";
import express from "express";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import {
  assertCreatorOwnership,
  createRequireAuth,
  requireCreator,
  requireOrgRole
} from "../src/middleware/auth";
import { errorHandler } from "../src/middleware/errorHandler";
import { InviteModel, UserModel, syncAllModelIndexes } from "../src/models";
import { createAuthRouter } from "../src/modules/auth/auth.routes";
import { createOrgRouter } from "../src/modules/orgs/org.routes";
import { generateInviteToken, maskEmail } from "../src/utils/crypto";
import { AUTH_COOKIE_NAME, verifySocketToken } from "../src/utils/jwt";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "http://localhost:4000",
  JWT_SECRET: "phase2-auth-secret-at-least-16-chars",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase2_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379"
});

describe("Phase 2 Auth, Invites, RBAC & Org Team Management", () => {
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

  it("Step 2.1: registers Brand & Creator, sets httpOnly cookie, logs in/out, rejects duplicates/bad creds, and issues socket tokens", async () => {
    const brandAgent = request.agent(app);

    const regBrand = await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Arun Mehta",
      email: "Arun@SkinCare.co",
      password: "Password@123",
      orgName: "SkinCare Co.",
      productCategory: "Skincare & Beauty"
    });

    expect(regBrand.status).toBe(201);
    expect(regBrand.body.showBrandOpening).toBe(true);
    expect(regBrand.body.orgRole).toBe("OWNER");
    expect(regBrand.body.user.email).toBe("arun@skincare.co");
    expect(regBrand.body.user.passwordHash).toBeUndefined();
    const cookies = regBrand.headers["set-cookie"] as string[] | undefined;
    expect(cookies?.some((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`) && c.includes("HttpOnly"))).toBe(true);

    // Duplicate email -> 409
    const dup = await request(app).post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Someone Else",
      email: "arun@skincare.co",
      password: "Password@123",
      handle: "@someone",
      primaryNiche: "Skincare"
    });
    expect(dup.status).toBe(409);

    // Creator registration -> 201 with showBrandOpening false
    const creatorReg = await request(app).post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Aarchi Bhabhor",
      email: "aarchi@creators.in",
      password: "Creator@1234",
      handle: "aarchicreates",
      primaryNiche: "Skincare"
    });
    expect(creatorReg.status).toBe(201);
    expect(creatorReg.body.showBrandOpening).toBe(false);
    expect(creatorReg.body.user.creatorProfile.handles[0].handle).toBe("@aarchicreates");

    // Wrong password -> 401
    const badLogin = await request(app).post("/api/v1/auth/login").send({
      email: "arun@skincare.co",
      password: "wrong-password"
    });
    expect(badLogin.status).toBe(401);

    // Valid /me and /socket-token
    const me = await brandAgent.get("/api/v1/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("arun@skincare.co");

    const socketRes = await brandAgent.get("/api/v1/auth/socket-token");
    expect(socketRes.status).toBe(200);
    const claims = verifySocketToken(socketRes.body.token, TEST_ENV.JWT_SECRET);
    expect(claims.purpose).toBe("socket");
    expect(claims.orgId).toBe(regBrand.body.organization._id);

    // Logout clears session cookie
    await brandAgent.post("/api/v1/auth/logout").expect(200);
    const afterLogout = await brandAgent.get("/api/v1/auth/me");
    expect(afterLogout.status).toBe(401);
  });

  it("Step 2.3 & 2.4: supports invite inspection (VALID/EXPIRED/USED), teammate onboarding, role updates, and last-Owner lock", async () => {
    const ownerAgent = request.agent(app);
    const ownerReg = await ownerAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Vikram Patel",
      email: "vikram@brandteam.in",
      password: "Password@123",
      orgName: "Kopi Craft Roasters"
    });
    const orgId = ownerReg.body.organization._id as string;

    // Owner updates org name
    const patchedOrg = await ownerAgent.patch(`/api/v1/orgs/${orgId}`).send({
      name: "Kopi Craft Roasters India"
    });
    expect(patchedOrg.status).toBe(200);
    expect(patchedOrg.body.organization.name).toBe("Kopi Craft Roasters India");

    // Owner invites a Campaign Manager
    const inviteRes = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "riya.manager@kopicraft.in",
      role: "CAMPAIGN_MANAGER"
    });
    expect(inviteRes.status).toBe(201);
    const inviteUrl = inviteRes.body.invite.inviteUrl as string;
    const rawToken = inviteUrl.split("/invite/")[1]!;

    // Inspect valid invite
    const inspectValid = await request(app).get(`/api/v1/invites/${rawToken}`);
    expect(inspectValid.status).toBe(200);
    expect(inspectValid.body.status).toBe("VALID");
    expect(inspectValid.body.emailMasked).toBe(maskEmail("riya.manager@kopicraft.in"));

    // Accept invite as new_user
    const managerAgent = request.agent(app);
    const acceptRes = await managerAgent.post(`/api/v1/invites/${rawToken}/accept`).send({
      mode: "new_user",
      name: "Riya Sen",
      password: "Manager@1234"
    });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.orgRole).toBe("CAMPAIGN_MANAGER");
    const managerUserId = acceptRes.body.user._id as string;

    // Re-inspecting shows USED; re-accepting fails 409
    const inspectUsed = await request(app).get(`/api/v1/invites/${rawToken}`);
    expect(inspectUsed.status).toBe(200);
    expect(inspectUsed.body.status).toBe("USED");

    const acceptAgain = await request(app).post(`/api/v1/invites/${rawToken}/accept`).send({
      mode: "new_user",
      name: "Dup",
      password: "Password@123"
    });
    expect(acceptAgain.status).toBe(409);

    // Expired invite returns status EXPIRED on GET and 410 on accept
    const { rawToken: expiredRaw, tokenHash: expiredHash } = generateInviteToken();
    const ownerDoc = await UserModel.findOne({ email: "vikram@brandteam.in" });
    await InviteModel.create({
      orgId: new mongoose.Types.ObjectId(orgId),
      email: "expired@kopicraft.in",
      role: "FINANCE_REVIEWER",
      tokenHash: expiredHash,
      expiresAt: new Date(Date.now() - 60_000),
      invitedBy: ownerDoc!._id
    });

    const inspectExp = await request(app).get(`/api/v1/invites/${expiredRaw}`);
    expect(inspectExp.status).toBe(200);
    expect(inspectExp.body.status).toBe("EXPIRED");

    const acceptExp = await request(app).post(`/api/v1/invites/${expiredRaw}/accept`).send({
      mode: "new_user",
      name: "Late User",
      password: "Password@123"
    });
    expect(acceptExp.status).toBe(410);

    // Roster & role change + minimum 1 Owner invariant
    const ownerId = ownerReg.body.user._id as string;
    const demoteSoleOwner = await ownerAgent
      .patch(`/api/v1/orgs/${orgId}/members/${ownerId}`)
      .send({ role: "CAMPAIGN_MANAGER" });
    expect(demoteSoleOwner.status).toBe(409);

    const removeSoleOwner = await ownerAgent.delete(`/api/v1/orgs/${orgId}/members/${ownerId}`);
    expect(removeSoleOwner.status).toBe(409);

    // Promote manager to FINANCE_REVIEWER then remove cleanly
    const roleUpdated = await ownerAgent
      .patch(`/api/v1/orgs/${orgId}/members/${managerUserId}`)
      .send({ role: "FINANCE_REVIEWER" });
    expect(roleUpdated.status).toBe(200);
    expect(roleUpdated.body.member.role).toBe("FINANCE_REVIEWER");

    const roster = await ownerAgent.get(`/api/v1/orgs/${orgId}/members`);
    expect(roster.status).toBe(200);
    expect(roster.body.members).toHaveLength(2);

    const removed = await ownerAgent.delete(`/api/v1/orgs/${orgId}/members/${managerUserId}`);
    expect(removed.status).toBe(200);

    // Existing user accept flow works cleanly after being re-invited
    const reInvite = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "riya.manager@kopicraft.in",
      role: "CAMPAIGN_MANAGER"
    });
    const reToken = (reInvite.body.invite.inviteUrl as string).split("/invite/")[1]!;
    const acceptExisting = await managerAgent
      .post(`/api/v1/invites/${reToken}/accept`)
      .send({ mode: "existing_user" });
    expect(acceptExisting.status).toBe(200);
    expect(acceptExisting.body.orgRole).toBe("CAMPAIGN_MANAGER");
  });

  it("Step 2.2: enforces strict RBAC across CAMPAIGN_MANAGER, FINANCE_REVIEWER, and CREATOR isolation", async () => {
    const ownerAgent = request.agent(app);
    const ownerRes = await ownerAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Neha Owner",
      email: "neha.owner@rbac.in",
      password: "Password@123",
      orgName: "RBAC Org"
    });
    const orgId = ownerRes.body.organization._id as string;

    // Create Campaign Manager and Finance Reviewer via invites
    const invMgr = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "mgr@rbac.in",
      role: "CAMPAIGN_MANAGER"
    });
    const mgrAgent = request.agent(app);
    await mgrAgent
      .post(`/api/v1/invites/${invMgr.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Mgr", password: "Password@123" });

    const invFin = await ownerAgent.post(`/api/v1/orgs/${orgId}/invites`).send({
      email: "fin@rbac.in",
      role: "FINANCE_REVIEWER"
    });
    const finAgent = request.agent(app);
    await finAgent
      .post(`/api/v1/invites/${invFin.body.invite.inviteUrl.split("/invite/")[1]}/accept`)
      .send({ mode: "new_user", name: "Fin", password: "Password@123" });

    // Create Creator + test RBAC endpoints requireAuth first
    const creatorAgent = request.agent(app);
    const creatorRes = await creatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Pooja",
      email: "pooja@rbac.in",
      password: "Password@123",
      handle: "@poojaglows",
      primaryNiche: "Skincare"
    });
    const creatorId = creatorRes.body.user._id as string;

    // Mount dedicated RBAC test routes before errorHandler cleanly
    const requireAuth = createRequireAuth(TEST_ENV);
    const isolatedApp = express();
    isolatedApp.use(cookieParser());
    isolatedApp.use(express.json());
    isolatedApp.use("/api/v1/auth", createAuthRouter(TEST_ENV));
    isolatedApp.use("/api/v1/orgs", createOrgRouter(TEST_ENV));
    isolatedApp.get(
      "/api/v1/rbac/orgs/:orgId/wallet",
      requireAuth,
      ...requireOrgRole(["OWNER", "FINANCE_REVIEWER"]),
      (_req, res) => res.json({ ok: true })
    );
    isolatedApp.post(
      "/api/v1/rbac/orgs/:orgId/campaigns",
      requireAuth,
      ...requireOrgRole(["OWNER", "CAMPAIGN_MANAGER"]),
      (_req, res) => res.json({ ok: true })
    );
    isolatedApp.get(
      "/api/v1/rbac/creator/:creatorId",
      requireAuth,
      requireCreator,
      (req, res) => {
        assertCreatorOwnership(String(req.params.creatorId), req);
        res.json({ ok: true });
      }
    );
    isolatedApp.use(errorHandler);

    const mgrLogin = await request(isolatedApp).post("/api/v1/auth/login").send({
      email: "mgr@rbac.in",
      password: "Password@123"
    });
    const finLogin = await request(isolatedApp).post("/api/v1/auth/login").send({
      email: "fin@rbac.in",
      password: "Password@123"
    });
    const creatorLogin = await request(isolatedApp).post("/api/v1/auth/login").send({
      email: "pooja@rbac.in",
      password: "Password@123"
    });

    const mgrCookie = (mgrLogin.headers["set-cookie"] as string[])[0]!;
    const finCookie = (finLogin.headers["set-cookie"] as string[])[0]!;
    const creatorCookie = (creatorLogin.headers["set-cookie"] as string[])[0]!;

    // CAMPAIGN_MANAGER blocked (403) on wallet & owner-only team invites, allowed (200) on campaigns
    expect(
      (await request(isolatedApp).get(`/api/v1/rbac/orgs/${orgId}/wallet`).set("Cookie", mgrCookie)).status
    ).toBe(403);
    expect(
      (
        await request(isolatedApp)
          .post(`/api/v1/orgs/${orgId}/invites`)
          .set("Cookie", mgrCookie)
          .send({ email: "x@rbac.in", role: "CAMPAIGN_MANAGER" })
      ).status
    ).toBe(403);
    expect(
      (await request(isolatedApp).post(`/api/v1/rbac/orgs/${orgId}/campaigns`).set("Cookie", mgrCookie)).status
    ).toBe(200);

    // FINANCE_REVIEWER blocked (403) on campaigns, allowed (200) on wallet
    expect(
      (await request(isolatedApp).post(`/api/v1/rbac/orgs/${orgId}/campaigns`).set("Cookie", finCookie)).status
    ).toBe(403);
    expect(
      (await request(isolatedApp).get(`/api/v1/rbac/orgs/${orgId}/wallet`).set("Cookie", finCookie)).status
    ).toBe(200);

    // CREATOR allowed on own resource, blocked (403) on other creator or brand org endpoints
    expect(
      (await request(isolatedApp).get(`/api/v1/rbac/creator/${creatorId}`).set("Cookie", creatorCookie)).status
    ).toBe(200);
    expect(
      (
        await request(isolatedApp)
          .get(`/api/v1/rbac/creator/${new mongoose.Types.ObjectId().toString()}`)
          .set("Cookie", creatorCookie)
      ).status
    ).toBe(403);
    expect(
      (await request(isolatedApp).get(`/api/v1/orgs/${orgId}`).set("Cookie", creatorCookie)).status
    ).toBe(403);
  });
});
