import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { formatINR } from "@verve/shared";
import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";
import { runWithOptionalTransaction } from "../db/transactions";
import { sendTransactionalEmail } from "../integrations/email";
import { publishRealtimeEvent } from "../integrations/realtime";
import {
  CampaignModel,
  CollaborationModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel
} from "../models";
import { transitionCollaboration } from "../modules/collaborations/collaboration.service";
import { refundEscrow } from "../modules/wallet/wallet.service";
import { WATCHDOG_QUEUE_NAME } from "../queues/lifecycle.queues";

const FORTY_EIGHT_HOURS_MS = 48 * 3_600_000;
const SEVENTY_TWO_HOURS_MS = 72 * 3_600_000;

export interface WatchdogSweepResult {
  draftRemindersSent: number;
  overdueSlotsReleased: number;
  brandNudgesSent: number;
}

/**
 * Pipeline 3 sweep:
 * 1) ACCEPTED with no ready v1 draft within 48h of `draftDueAt` -> single reminder (`draftReminderSentAt`).
 * 2) ACCEPTED overdue >= 72h past `draftDueAt` -> `RELEASED`, refund escrow, void invoice, reopen slot.
 * 3) DRAFT_SUBMITTED unreviewed >= 72h -> nudge Brand Owner/Campaign Managers at most every 72h (`lastBrandNudgeAt`).
 */
export async function runWatchdogSweep(params: {
  env: AppEnv;
  now?: Date;
}): Promise<WatchdogSweepResult> {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  let draftRemindersSent = 0;
  let overdueSlotsReleased = 0;
  let brandNudgesSent = 0;

  // 1 & 2. Check ACCEPTED collaborations against draftDueAt deadlines
  const acceptedCollabs = await CollaborationModel.find({
    status: "ACCEPTED",
    draftDueAt: { $ne: null }
  });

  for (const collab of acceptedCollabs) {
    if (!collab.draftDueAt) continue;
    const dueMs = collab.draftDueAt.getTime();
    const hasSubmittedReadyV1 = collab.drafts.some((d) => d.processingStatus === "READY");
    if (hasSubmittedReadyV1) continue;

    // >= 72h past draftDueAt -> release slot & refund escrow atomically
    if (nowMs >= dueMs + SEVENTY_TWO_HOURS_MS) {
      const invoice = await InvoiceModel.findOne({ collaborationId: collab._id });
      const campaign = await CampaignModel.findById(collab.campaignId).select("title");

      await runWithOptionalTransaction(async (session) => {
        let transitioned = false;
        let refunded = false;

        try {
          await transitionCollaboration({
            collaborationId: collab._id,
            toStatus: "RELEASED",
            expectedFromStatus: "ACCEPTED",
            actorId: null,
            detail: `Draft overdue >= 72h past ${collab.draftDueAt!.toISOString()}; watchdog released slot`,
            session,
            emitRealtime: false
          });
          transitioned = true;

          if (collab.escrowLocked > 0) {
            await refundEscrow({
              orgId: collab.orgId,
              lockPaise: collab.escrowLocked,
              collaborationId: collab._id,
              invoiceId: invoice?._id ?? null,
              description: `Watchdog overdue slot release (${campaign?.title ?? "Campaign"})`,
              session
            });
            refunded = true;
          }

          if (invoice && invoice.status === "LOCKED") {
            await InvoiceModel.updateOne(
              { _id: invoice._id, status: "LOCKED" },
              {
                $set: { status: "VOID" },
                $push: {
                  auditLog: {
                    at: now,
                    event: "SLOT_RELEASED_OVERDUE",
                    detail: "Creator failed to submit Draft v1 within 72h grace period; escrow refunded"
                  }
                }
              },
              session ? { session } : undefined
            );
          }

          await CampaignModel.updateOne(
            { _id: collab.campaignId, slotsFilled: { $gt: 0 } },
            { $inc: { slotsFilled: -1, budgetCommitted: -collab.escrowLocked } },
            session ? { session } : undefined
          );
        } catch (err) {
          if (!session) {
            if (refunded && collab.escrowLocked > 0) {
              await OrganizationModel.updateOne(
                { _id: collab.orgId },
                {
                  $inc: {
                    walletBalance: -collab.escrowLocked,
                    lockedBalance: collab.escrowLocked
                  }
                }
              ).catch(() => undefined);
            }
            if (transitioned) {
              await CollaborationModel.updateOne(
                { _id: collab._id, status: "RELEASED" },
                { $set: { status: "ACCEPTED" }, $pop: { auditTrail: 1 } }
              ).catch(() => undefined);
            }
          }
          throw err;
        }
      });

      const org = await OrganizationModel.findById(collab.orgId).select("members");
      const brandIds = (org?.members ?? [])
        .filter((m) => m.role === "OWNER" || m.role === "CAMPAIGN_MANAGER")
        .map((m) => m.userId);

      const notifs = await NotificationModel.create([
        {
          userId: collab.creatorId,
          orgId: collab.orgId,
          type: "breach",
          title: `Slot Released · ${campaign?.title ?? "Campaign"}`,
          body: "Draft v1 missed the 72h grace deadline. Your slot was released.",
          actionLabel: "Dashboard",
          link: "/creator/dashboard"
        },
        ...brandIds.map((uid) => ({
          userId: uid,
          orgId: collab.orgId,
          type: "draft" as const,
          title: `Slot Reopened · ${campaign?.title ?? "Campaign"}`,
          body: `Overdue creator slot released and ${formatINR(collab.escrowLocked)} returned to wallet.`,
          actionLabel: "Open Wallet",
          link: "/brand/wallet"
        }))
      ]);

      for (const notif of notifs) {
        publishRealtimeEvent({
          event: "notification.created",
          userIds: [notif.userId.toString()],
          orgIds: [collab.orgId.toString()],
          data: {
            id: notif._id.toString(),
            type: notif.type,
            title: notif.title,
            body: notif.body,
            link: notif.link
          }
        });
      }

      publishRealtimeEvent({
        event: "collaboration.updated",
        userIds: [collab.creatorId.toString()],
        orgIds: [collab.orgId.toString()],
        data: {
          collaborationId: collab._id.toString(),
          campaignId: collab.campaignId.toString(),
          fromStatus: "ACCEPTED",
          toStatus: "RELEASED"
        }
      });

      overdueSlotsReleased += 1;
      continue;
    }

    // Within 48h of deadline -> send one reminder (`draftReminderSentAt`)
    if (nowMs >= dueMs - FORTY_EIGHT_HOURS_MS && collab.draftReminderSentAt === null) {
      const marked = await CollaborationModel.findOneAndUpdate(
        { _id: collab._id, status: "ACCEPTED", draftReminderSentAt: null },
        { $set: { draftReminderSentAt: now } },
        { new: true }
      );
      if (!marked) continue;

      const [campaign, creator] = await Promise.all([
        CampaignModel.findById(collab.campaignId).select("title"),
        UserModel.findById(collab.creatorId).select("email name")
      ]);

      const notif = await NotificationModel.create({
        userId: collab.creatorId,
        orgId: collab.orgId,
        type: "draft",
        title: `Draft Due Soon · ${campaign?.title ?? "Campaign"}`,
        body: `Your Draft v1 is due by ${collab.draftDueAt.toISOString().slice(0, 10)}. Upload in Studio to retain your slot.`,
        actionLabel: "Upload Draft",
        link: `/creator/collaborations/${collab._id.toString()}`
      });

      publishRealtimeEvent({
        event: "notification.created",
        userIds: [notif.userId.toString()],
        data: {
          id: notif._id.toString(),
          type: notif.type,
          title: notif.title,
          body: notif.body,
          link: notif.link
        }
      });

      if (creator?.email) {
        await sendTransactionalEmail(
          {
            to: creator.email,
            subject: `[Verve Reminder] Draft v1 due soon for ${campaign?.title ?? "Campaign"}`,
            text: `Hi ${creator.name}, your Draft v1 is due within 48 hours (${collab.draftDueAt.toISOString()}).`,
            html: `<p>Hi ${creator.name}, your Draft v1 is due within 48 hours.</p>`
          },
          params.env
        );
      }

      draftRemindersSent += 1;
    }
  }

  // 3. Check DRAFT_SUBMITTED unreviewed > 72h -> nudge Brand Owner / Campaign Manager
  const submittedCollabs = await CollaborationModel.find({
    status: "DRAFT_SUBMITTED"
  });

  const nudgeCutoff = new Date(nowMs - SEVENTY_TWO_HOURS_MS);
  for (const collab of submittedCollabs) {
    const submittedAudit = [...collab.auditTrail]
      .reverse()
      .find((entry) => entry.toStatus === "DRAFT_SUBMITTED");
    const latestDraft = collab.drafts[collab.drafts.length - 1];
    const submittedAt = submittedAudit?.at ?? latestDraft?.uploadedAt ?? collab.updatedAt;

    if (nowMs - new Date(submittedAt).getTime() < SEVENTY_TWO_HOURS_MS) {
      continue;
    }

    if (
      collab.lastBrandNudgeAt &&
      collab.lastBrandNudgeAt.getTime() > nudgeCutoff.getTime()
    ) {
      continue;
    }

    const lockedForNudge = await CollaborationModel.findOneAndUpdate(
      {
        _id: collab._id,
        status: "DRAFT_SUBMITTED",
        $or: [{ lastBrandNudgeAt: null }, { lastBrandNudgeAt: { $lte: nudgeCutoff } }]
      },
      { $set: { lastBrandNudgeAt: now } },
      { new: true }
    );
    if (!lockedForNudge) continue;

    const [campaign, org] = await Promise.all([
      CampaignModel.findById(collab.campaignId).select("title"),
      OrganizationModel.findById(collab.orgId).select("members")
    ]);

    const reviewerIds = (org?.members ?? [])
      .filter((m) => m.role === "OWNER" || m.role === "CAMPAIGN_MANAGER")
      .map((m) => m.userId);

    if (reviewerIds.length > 0) {
      const created = await NotificationModel.create(
        reviewerIds.map((uid) => ({
          userId: uid,
          orgId: collab.orgId,
          type: "draft" as const,
          title: `Review Overdue · ${campaign?.title ?? "Campaign"}`,
          body: "Submitted draft has awaited brand review for over 72 hours.",
          actionLabel: "Review Studio",
          link: `/brand/collaborations/${collab._id.toString()}/review`
        }))
      );

      for (const notif of created) {
        publishRealtimeEvent({
          event: "notification.created",
          userIds: [notif.userId.toString()],
          orgIds: [collab.orgId.toString()],
          data: {
            id: notif._id.toString(),
            type: notif.type,
            title: notif.title,
            body: notif.body,
            link: notif.link
          }
        });
      }

      const reviewerUsers = await UserModel.find({ _id: { $in: reviewerIds } }).select("email");
      for (const reviewer of reviewerUsers) {
        if (reviewer.email) {
          await sendTransactionalEmail(
            {
              to: reviewer.email,
              subject: `[Verve Nudge] Draft awaiting review: ${campaign?.title ?? "Campaign"}`,
              text: "A creator draft has waited over 72 hours for review in Video Studio.",
              html: "<p>A creator draft has waited over 72 hours for review in Video Studio.</p>"
            },
            params.env
          );
        }
      }
    }

    brandNudgesSent += 1;
  }

  return {
    draftRemindersSent,
    overdueSlotsReleased,
    brandNudgesSent
  };
}

export function startWatchdogWorker(params: { env: AppEnv }) {
  const queueConn = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });
  const workerConn = new IORedis(params.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });

  const queue = new Queue(WATCHDOG_QUEUE_NAME, {
    connection: queueConn,
    defaultJobOptions: {
      removeOnComplete: { age: 86_400 },
      removeOnFail: false
    }
  });

  const worker = new Worker(
    WATCHDOG_QUEUE_NAME,
    async () => {
      const result = await runWatchdogSweep({ env: params.env });
      logger.info(result, "Watchdog sweep finished");
      return result;
    },
    {
      connection: workerConn,
      concurrency: 1
    }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Watchdog worker failed");
  });

  void queue
    .upsertJobScheduler(
      "deadline-watchdog-interval",
      { every: params.env.WATCHDOG_INTERVAL_MS },
      { name: "watchdog-sweep" }
    )
    .catch((err) => logger.error({ err }, "Failed scheduling watchdog interval"));

  return {
    queue,
    worker,
    async close() {
      await worker.close().catch(() => undefined);
      await queue.close().catch(() => undefined);
      await workerConn.quit().catch(() => workerConn.disconnect());
      await queueConn.quit().catch(() => queueConn.disconnect());
    }
  };
}
