import http from "http";
import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { logger } from "./config/logger";
import { connectMongo, disconnectMongo } from "./db/mongo";
import { connectRedis, disconnectRedis } from "./db/redis";
import { createR2Service } from "./integrations/r2";
import { publishRealtimeEvent } from "./integrations/realtime";
import { attachSocketGateway, closeSocketGateway } from "./integrations/socket";
import { CampaignModel, CollaborationModel, OrganizationModel } from "./models";
import { createInMemoryAttributionStore } from "./modules/attribution/attribution.store";
import { transitionCollaboration } from "./modules/collaborations/collaboration.service";
import { processSettlementJob } from "./modules/settlement/settlement.service";
import { buildSettlementJobId, buildVerifyJobId, type LifecycleQueueDispatcher } from "./queues/lifecycle.queues";
import { buildMediaJobId, type MediaQueueDispatcher } from "./queues/media.queue";
import { processMediaJob } from "./workers/media.worker";

async function tryConnectRedisWithDevFallback(redisUrl: string, isDevelopment: boolean): Promise<boolean> {
  if (!isDevelopment) {
    await connectRedis(redisUrl);
    return true;
  }

  try {
    await Promise.race([
      connectRedis(redisUrl),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Redis connection timeout in local dev")), 1500)
      )
    ]);
    return true;
  } catch (err) {
    logger.warn(
      { err: err instanceof Error ? err.message : String(err) },
      "Redis unavailable locally — booting dev API with in-memory attribution cache & inline demo fallbacks"
    );
    await disconnectRedis().catch(() => undefined);
    return false;
  }
}

async function startServer(): Promise<void> {
  const env = loadEnv();

  await connectMongo(env.MONGODB_URI);
  const redisReady = await tryConnectRedisWithDevFallback(
    env.REDIS_URL,
    env.NODE_ENV === "development"
  );

  let app;
  if (redisReady) {
    app = createApp({ env });
  } else {
    const r2Service = createR2Service(env);
    const inMemoryStore = createInMemoryAttributionStore();

    const devMediaQueue: MediaQueueDispatcher = {
      async enqueueTranscode(data) {
        const jobId = buildMediaJobId(data.collaborationId, data.version);
        setImmediate(() => {
          void (async () => {
            if (env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY) {
              await processMediaJob(data, { env, r2: r2Service, isFinalAttempt: true });
              return;
            }
            const collab = await CollaborationModel.findById(data.collaborationId);
            if (!collab) return;
            const processedFields = {
              "drafts.$.processingStatus": "READY",
              "drafts.$.previewUrl":
                "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
              "drafts.$.durationSec": 42,
              "drafts.$.fps": 30
            };
            if (collab.status === "ACCEPTED" || collab.status === "CHANGES_REQUESTED") {
              const [campaign, org] = await Promise.all([
                CampaignModel.findById(collab.campaignId).select("title"),
                OrganizationModel.findById(collab.orgId).select("members")
              ]);
              const brandRecipients = (org?.members ?? [])
                .filter((m) => m.role === "OWNER" || m.role === "CAMPAIGN_MANAGER")
                .map((m) => ({
                  userId: m.userId,
                  orgId: collab.orgId,
                  type: "draft" as const,
                  title: `Draft v${data.version} Ready`,
                  body: `${campaign?.title ?? "Campaign"} draft v${data.version} ready for review.`,
                  actionLabel: "Review Studio",
                  link: `/brand/collaborations/${data.collaborationId}/review`
                }));
              await transitionCollaboration({
                collaborationId: collab._id,
                toStatus: "DRAFT_SUBMITTED",
                actorId: collab.creatorId,
                detail: `Draft v${data.version} ready in local dev demo mode`,
                filter: { "drafts.version": data.version },
                set: processedFields,
                notifications: brandRecipients
              });
            } else {
              await CollaborationModel.updateOne(
                { _id: collab._id, "drafts.version": data.version },
                { $set: processedFields }
              );
            }
            publishRealtimeEvent({
              event: "draft.processed",
              userIds: [collab.creatorId.toString()],
              orgIds: [collab.orgId.toString()],
              data: { collaborationId: data.collaborationId, version: data.version, processingStatus: "READY" }
            });
          })().catch((err) => logger.error({ err }, "Dev inline media fallback failed"));
        });
        return { jobId };
      },
      async close() {}
    };

    const devLifecycleQueues: LifecycleQueueDispatcher = {
      async enqueueVerification(data) {
        return { jobId: buildVerifyJobId(data.collaborationId, data.dayNumber, data.isConfirmCheck) };
      },
      async cancelPendingVerifications() {},
      async enqueueSettlement(data) {
        const jobId = buildSettlementJobId(data.collaborationId);
        setImmediate(() => {
          void processSettlementJob(data.collaborationId, {
            env,
            r2: r2Service,
            attributionStore: inMemoryStore,
            throwOnPdfFailure: false
          }).catch((err) => logger.error({ err }, "Dev inline settlement failed"));
        });
        return { jobId };
      },
      async close() {}
    };

    app = createApp({
      env,
      r2Service,
      mediaQueue: devMediaQueue,
      attributionStore: inMemoryStore,
      lifecycleQueues: devLifecycleQueues
    });
  }

  const httpServer = http.createServer(app);
  const io = attachSocketGateway(httpServer, env);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV, redisReady }, "Verve API & Socket.IO listening");
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down Verve API gracefully");

    await closeSocketGateway(io);
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
    await disconnectRedis();
    await disconnectMongo();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startServer().catch((err) => {
  logger.error({ err }, "Failed to start Verve API server");
  process.exit(1);
});
