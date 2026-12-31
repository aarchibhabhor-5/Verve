import http from "http";
import type { AddressInfo } from "net";
import mongoose from "mongoose";
import { io as socketClient, type Socket } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { attachSocketGateway, closeSocketGateway } from "../src/integrations/socket";
import { CampaignModel, CollaborationModel, syncAllModelIndexes } from "../src/models";
import {
  createInMemoryAttributionStore
} from "../src/modules/attribution/attribution.store";
import type { LifecycleQueueDispatcher } from "../src/queues/lifecycle.queues";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "https://vrv.io",
  JWT_SECRET: "phase9-socket-dashboards-secret-16",
  MONGODB_URI: `mongodb://127.0.0.1:27017/verve_phase9_test_${Date.now()}`,
  REDIS_URL: "redis://127.0.0.1:6379",
  DEMO_MODE: "true"
});

function waitForSocketEvent<T = Record<string, unknown>>(
  socket: Socket,
  eventName: string,
  timeoutMs = 5000
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out waiting for socket event "${eventName}"`)),
      timeoutMs
    );
    socket.once(eventName, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

describe("Phase 9: Real-Time Socket.IO, Notifications, Dashboards, Creator Profile & Conversions", () => {
  const store = createInMemoryAttributionStore();
  const noopLifecycleQueues: LifecycleQueueDispatcher = {
    async enqueueVerification() {
      return { jobId: "noop" };
    },
    async cancelPendingVerifications() {},
    async enqueueSettlement() {
      return { jobId: "noop" };
    },
    async close() {}
  };

  const app = createApp({
    env: TEST_ENV,
    attributionStore: store,
    lifecycleQueues: noopLifecycleQueues
  });

  let httpServer: http.Server;
  let baseUrl: string;
  let ioGateway: ReturnType<typeof attachSocketGateway> | null = null;
  const openSockets: Socket[] = [];

  beforeAll(async () => {
    await mongoose.connect(TEST_ENV.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await syncAllModelIndexes();

    httpServer = http.createServer(app);
    ioGateway = attachSocketGateway(httpServer, TEST_ENV);
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", () => resolve());
    });
    const port = (httpServer.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    for (const s of openSockets) {
      s.disconnect();
    }
    await closeSocketGateway(ioGateway);
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  async function connectAuthedSocket(token: string): Promise<Socket> {
    const sock = socketClient(baseUrl, {
      auth: { token },
      transports: ["websocket"],
      forceNew: true
    });
    openSockets.push(sock);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Socket connect timeout")), 5000);
      sock.once("connect", () => {
        clearTimeout(timer);
        resolve();
      });
      sock.once("connect_error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    return sock;
  }

  it("Steps 9.1–9.3: pushes authenticated Socket.IO events, manages notification read states, aggregates dashboards/earnings, syncs creator media kit & dedupes P2 conversions", async () => {
    // Unauthorized socket handshake rejects cleanly
    await expect(
      new Promise<void>((resolve, reject) => {
        const badSock = socketClient(baseUrl, {
          auth: { token: "invalid-token" },
          transports: ["websocket"],
          reconnection: false
        });
        openSockets.push(badSock);
        badSock.once("connect", () => reject(new Error("Invalid socket token should not connect")));
        badSock.once("connect_error", () => {
          badSock.close();
          resolve();
        });
      })
    ).resolves.toBeUndefined();

    // Register Brand, Rival Brand & Creator
    const brandAgent = request.agent(app);
    const brandReg = await brandAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Arun Owner",
      email: "arun.p9@brand.co",
      password: "Password@123",
      orgName: "SkinCare Co P9",
      productCategory: "Skincare"
    });
    const orgId = brandReg.body.organization._id as string;

    const rivalAgent = request.agent(app);
    await rivalAgent.post("/api/v1/auth/register").send({
      accountType: "BRAND",
      name: "Rival Owner",
      email: "rival.p9@brand.co",
      password: "Password@123",
      orgName: "Rival Org P9"
    });

    const creatorAgent = request.agent(app);
    const creatorReg = await creatorAgent.post("/api/v1/auth/register").send({
      accountType: "CREATOR",
      name: "Aarchi Bhabhor",
      email: "aarchi.p9@creator.in",
      password: "Password@123",
      handle: "@aarchicreates",
      primaryNiche: "Skincare"
    });
    const creatorId = creatorReg.body.user._id as string;

    // Fetch short-lived socket tokens & connect authenticated clients
    const [brandTok, creatorTok, rivalTok] = await Promise.all([
      brandAgent.get("/api/v1/auth/socket-token").expect(200),
      creatorAgent.get("/api/v1/auth/socket-token").expect(200),
      rivalAgent.get("/api/v1/auth/socket-token").expect(200)
    ]);

    const [brandSocket, creatorSocket, rivalSocket] = await Promise.all([
      connectAuthedSocket(brandTok.body.token),
      connectAuthedSocket(creatorTok.body.token),
      connectAuthedSocket(rivalTok.body.token)
    ]);

    let rivalReceivedLeak = false;
    rivalSocket.on("collaboration.updated", () => {
      rivalReceivedLeak = true;
    });
    rivalSocket.on("notification.created", () => {
      rivalReceivedLeak = true;
    });

    // Wallet deposit + campaign + publish + creator apply
    await brandAgent.post(`/api/v1/orgs/${orgId}/wallet/deposit`).send({ amountPaise: 10_000_000 }).expect(201);
    const cmpRes = await brandAgent
      .post("/api/v1/campaigns")
      .send({
        title: "Glow Hydration Serum",
        productCategory: "Skincare",
        targetAudience: "Urban 18-30",
        niches: ["Skincare"],
        briefMarkdown: "## Morning skincare texture short",
        deliverables: [{ type: "SHORT", count: 1 }],
        requiredTags: { mentions: ["@skincare"], hashtags: ["#ad"] },
        compensationType: "AFFILIATE_CPC",
        payoutPerCreator: 1_500_000,
        cpcRate: 500,
        maxBonusPerCreator: 500_000,
        targetUrl: "https://skincare.co/serum",
        liveDurationDays: 3,
        draftTurnaroundDays: 5,
        applicationDeadline: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        slots: 2,
        budgetTotal: 4_000_000
      })
      .expect(201);
    const campaignId = cmpRes.body.campaign._id as string;
    await brandAgent.post(`/api/v1/campaigns/${campaignId}/publish`).expect(200);

    const applyRes = await creatorAgent
      .post(`/api/v1/campaigns/${campaignId}/apply`)
      .send({
        pitch: "Morning texture daylight routine showcase.",
        selectedPlatform: "YOUTUBE",
        contentFormat: "YouTube Short",
        proposedTurnaroundDays: 4,
        publishWindow: "Within 48h",
        shippingPreference: "HAVE_PRODUCT",
        ratePreference: "ACCEPT_OFFER",
        usageRightsAccepted: true,
        complianceConfirmed: true
      })
      .expect(201);
    const collabId = applyRes.body.collaboration.id as string;

    // Accept triggers real-time Socket.IO events on BOTH creator & brand sockets
    const creatorNotifPromise = waitForSocketEvent<{ type: string; title: string }>(
      creatorSocket,
      "notification.created"
    );
    const brandUpdatePromise = waitForSocketEvent<{ toStatus: string }>(
      brandSocket,
      "collaboration.updated"
    );

    await brandAgent.post(`/api/v1/collaborations/${collabId}/accept`).expect(200);

    const [creatorNotifEvent, brandUpdateEvent] = await Promise.all([
      creatorNotifPromise,
      brandUpdatePromise
    ]);
    expect(creatorNotifEvent.type).toBe("accepted");
    expect(brandUpdateEvent.toStatus).toBe("ACCEPTED");
    expect(rivalReceivedLeak).toBe(false);

    // Notifications API (GET + mark read + cross-user 404 isolation + read-all)
    const creatorNotifs = await creatorAgent.get("/api/v1/notifications").expect(200);
    expect(creatorNotifs.body.items).toHaveLength(1);
    expect(creatorNotifs.body.unreadCount).toBe(1);
    const notifId = creatorNotifs.body.items[0].id as string;

    // Brand user cannot mark Creator notification read
    await brandAgent.post(`/api/v1/notifications/${notifId}/read`).expect(404);

    const readOne = await creatorAgent.post(`/api/v1/notifications/${notifId}/read`).expect(200);
    expect(readOne.body.notification.isRead).toBe(true);
    expect(readOne.body.unreadCount).toBe(0);

    // Generate tracking link + simulate 100 verified clicks + urgent revision draft comment
    const linkRes = await creatorAgent
      .post(`/api/v1/collaborations/${collabId}/tracking-link`)
      .expect(200);
    const slug = linkRes.body.slug as string;

    await CollaborationModel.findByIdAndUpdate(collabId, {
      $set: {
        status: "CHANGES_REQUESTED",
        verifiedClicks: 100,
        drafts: [
          {
            version: 1,
            rawKey: "drafts/v1.mp4",
            processingStatus: "READY",
            decision: "CHANGES_REQUESTED",
            comments: [
              {
                _id: new mongoose.Types.ObjectId(),
                timestampSec: 14.02,
                authorId: new mongoose.Types.ObjectId(brandReg.body.user._id),
                authorName: "Arun Owner",
                authorRole: "OWNER",
                text: "Keep texture close-up sharp at 14s",
                resolved: false,
                createdAt: new Date()
              }
            ]
          }
        ]
      }
    });

    // Step 9.3: Creator Profile updates + public profile reflection + payout masking
    const profileUpdate = await creatorAgent
      .put("/api/v1/creators/me/profile")
      .send({
        displayName: "Aarchi Bhabhor Studio",
        tagline: "D2C Skincare & Clean Texture Shorts",
        bio: "High-retention natural light routines & macro swatches.",
        niches: ["Skincare", "Lifestyle"],
        handles: [
          {
            platform: "YOUTUBE",
            handle: "@aarchicreates",
            followers: 148_000,
            engagementRate: 6.8,
            verified: true
          }
        ],
        audience: {
          topCities: ["Mumbai (28%)", "Bengaluru (21%)", "Delhi NCR (18%)"],
          ageSplit: ["18-24 (48%)", "25-34 (41%)"],
          genderSplit: ["68% Female", "32% Male"]
        },
        payoutDetails: {
          method: "UPI",
          upiId: "aarchisecret@okhdfcbank",
          panMasked: "ABCDE1234F"
        }
      })
      .expect(200);

    expect(profileUpdate.body.creatorProfile.displayName).toBe("Aarchi Bhabhor Studio");
    expect(profileUpdate.body.creatorProfile.payoutDetails.upiId).toBe("aar***@okhdfcbank");
    expect(profileUpdate.body.creatorProfile.payoutDetails.panMasked).toBe("ABCDE1234F");

    // Brand Applicant Drawer sees updated public Media Kit without raw secrets
    const pubProfile = await brandAgent.get(`/api/v1/creators/${creatorId}/public-profile`).expect(200);
    expect(pubProfile.body.creator.displayName).toBe("Aarchi Bhabhor Studio");
    expect(pubProfile.body.creator.audience.topCities).toHaveLength(3);
    expect(pubProfile.body.creator.payoutDetails).toBeUndefined();

    // Portfolio presign & clip add
    const portUp = await creatorAgent
      .post("/api/v1/creators/me/portfolio/upload-url")
      .send({ filename: "reel-highlight.mp4", contentType: "video/mp4", sizeBytes: 1_000_000 })
      .expect(200);
    expect(portUp.body.key).toMatch(new RegExp(`^portfolio/${creatorId}/`));
    const portAdd = await creatorAgent
      .post("/api/v1/creators/me/portfolio")
      .send({ title: "Monsoon Dewy Barrier Routine", platform: "YOUTUBE", views: "312K Views" })
      .expect(201);
    expect(portAdd.body.creatorProfile.portfolio).toHaveLength(1);

    // P2 Conversions endpoint: validates conversionKey & dedupes orderId
    const rawCmp = await CampaignModel.findById(campaignId).select("conversionKey");
    await request(app)
      .post("/api/v1/conversions")
      .send({
        slug,
        conversionKey: "wrong-key-value",
        orderId: "ORD-1001",
        orderValuePaise: 129_900
      })
      .expect(401);

    const conv1 = await request(app)
      .post("/api/v1/conversions")
      .send({
        slug,
        conversionKey: rawCmp!.conversionKey,
        orderId: "ORD-1001",
        orderValuePaise: 129_900
      })
      .expect(201);
    expect(conv1.body.deduplicated).toBe(false);

    const convDup = await request(app)
      .post("/api/v1/conversions")
      .send({
        slug,
        conversionKey: rawCmp!.conversionKey,
        orderId: "ORD-1001",
        orderValuePaise: 129_900
      })
      .expect(200);
    expect(convDup.body.deduplicated).toBe(true);
    expect((await CollaborationModel.findById(collabId))?.conversions).toBe(1);

    // Step 9.2: Aggregated Dashboards & Earnings exact KPI parity
    await creatorAgent.get("/api/v1/brand/dashboard").expect(403);
    const brandDash = await brandAgent.get("/api/v1/brand/dashboard").expect(200);
    expect(brandDash.body.organization.name).toBe("SkinCare Co P9");
    expect(brandDash.body.kpis.activeCampaigns).toBe(1);
    expect(brandDash.body.kpis.lockedEscrowPaise).toBe(2_000_000);
    expect(brandDash.body.kpis.verifiedClicks).toBe(100);
    expect(brandDash.body.campaigns[0].conversionKey).toBeUndefined();

    const creatorDash = await creatorAgent.get("/api/v1/creator/dashboard").expect(200);
    expect(creatorDash.body.kpis.revisionQueueCount).toBe(1);
    expect(creatorDash.body.kpis.upcomingEscrowPaise).toBe(1_350_000); // 1,500,000 * 0.90 net
    expect(creatorDash.body.urgentRevisions).toHaveLength(1);
    expect(creatorDash.body.urgentRevisions[0].comments[0].timestampSec).toBe(14.02);

    const creatorEarnings = await creatorAgent.get("/api/v1/creator/earnings").expect(200);
    expect(creatorEarnings.body.totals.escrowLockedNetPaise).toBe(
      creatorDash.body.kpis.upcomingEscrowPaise
    );
    expect(creatorEarnings.body.deals[0].projectedBonusPaise).toBe(50_000); // 100 clicks * 500p
    expect(creatorEarnings.body.invoices).toHaveLength(1);
  });
});
