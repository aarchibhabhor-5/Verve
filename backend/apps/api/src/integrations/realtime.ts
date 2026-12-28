import { logger } from "../config/logger";

export type RealtimeEventName =
  | "collaboration.updated"
  | "notification.created"
  | "verification.checked"
  | "breach.detected"
  | "draft.processed";

export interface RealtimeDispatchPayload {
  event: RealtimeEventName;
  userIds?: string[];
  orgIds?: string[];
  data: Record<string, unknown>;
}

export type RealtimePublisher = (payload: RealtimeDispatchPayload) => void;

let activePublisher: RealtimePublisher | null = null;

/** Attaches the live Socket.IO emitter once initialized (Phase 9). */
export function registerRealtimePublisher(publisher: RealtimePublisher | null): void {
  activePublisher = publisher;
}

/** Dispatches a domain realtime event to subscribers or logs cleanly until Socket.IO attaches. */
export function publishRealtimeEvent(payload: RealtimeDispatchPayload): void {
  if (activePublisher) {
    try {
      activePublisher(payload);
    } catch (err) {
      logger.warn({ err, event: payload.event }, "Failed to emit realtime event");
    }
    return;
  }

  logger.debug(
    {
      event: payload.event,
      userIds: payload.userIds,
      orgIds: payload.orgIds
    },
    "Realtime event buffered/skipped (Socket.IO gateway not attached)"
  );
}
