"use client";

import { io, type Socket } from "socket.io-client";
import { apiGet } from "./apiClient";

export type VerveRealtimeEventName =
  | "notification.created"
  | "collaboration.updated"
  | "verification.checked"
  | "breach.detected"
  | "draft.processed";

export type VerveRealtimeListener = (
  eventName: VerveRealtimeEventName,
  payload: Record<string, unknown>
) => void;

const REALTIME_EVENTS: VerveRealtimeEventName[] = [
  "notification.created",
  "collaboration.updated",
  "verification.checked",
  "breach.detected",
  "draft.processed"
];

let sharedSocket: Socket | null = null;
let connectingPromise: Promise<Socket | null> | null = null;
const activeListeners = new Set<VerveRealtimeListener>();

function resolveSocketOrigin(): string {
  if (process.env.NEXT_PUBLIC_API_ORIGIN) {
    return process.env.NEXT_PUBLIC_API_ORIGIN;
  }
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:4000`;
  }
  return "http://127.0.0.1:4000";
}

async function ensureConnectedSocket(): Promise<Socket | null> {
  if (sharedSocket?.connected) {
    return sharedSocket;
  }
  if (connectingPromise) {
    return connectingPromise;
  }

  connectingPromise = (async () => {
    try {
      const { token } = await apiGet<{ token: string; expiresInSec: number }>(
        "/api/v1/auth/socket-token"
      );

      const socket = io(resolveSocketOrigin(), {
        auth: { token },
        transports: ["websocket", "polling"],
        withCredentials: true,
        reconnection: true,
        reconnectionAttempts: 5
      });

      for (const eventName of REALTIME_EVENTS) {
        socket.on(eventName, (payload: Record<string, unknown>) => {
          activeListeners.forEach((listener) => {
            try {
              listener(eventName, payload ?? {});
            } catch {
              // Isolate listener errors
            }
          });
        });
      }

      sharedSocket = socket;
      return socket;
    } catch {
      // Unauthenticated preview or API offline — fail silently without console spam
      return null;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

/** Subscribes to live Socket.IO portal events and returns a clean unsubscribe handler. */
export function subscribeRealtime(listener: VerveRealtimeListener): () => void {
  activeListeners.add(listener);
  void ensureConnectedSocket();

  return () => {
    activeListeners.delete(listener);
    if (activeListeners.size === 0 && sharedSocket) {
      sharedSocket.disconnect();
      sharedSocket = null;
    }
  };
}

export function disconnectRealtimeSocket(): void {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }
}
