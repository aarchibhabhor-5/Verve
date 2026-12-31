import type { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";
import { OrganizationModel } from "../models";
import { verifySocketToken } from "../utils/jwt";
import { registerRealtimePublisher } from "./realtime";

/**
 * Attaches an authenticated Socket.IO gateway to the HTTP server.
 * Verified sockets join `user:{userId}` and (for Brand org members) `org:{orgId}`.
 */
export function attachSocketGateway(
  httpServer: HttpServer,
  env: AppEnv
): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.WEB_ORIGIN,
      credentials: true
    },
    path: "/socket.io"
  });

  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token;
      const headerAuth = socket.handshake.headers.authorization;
      const rawToken =
        typeof authToken === "string" && authToken.trim().length > 0
          ? authToken.trim()
          : typeof headerAuth === "string" && headerAuth.startsWith("Bearer ")
            ? headerAuth.slice("Bearer ".length).trim()
            : "";

      if (!rawToken) {
        next(new Error("UNAUTHORIZED: Missing socket token"));
        return;
      }

      const claims = verifySocketToken(rawToken, env.JWT_SECRET);
      socket.data.auth = claims;
      next();
    } catch (err) {
      next(err instanceof Error ? err : new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", async (socket) => {
    const claims = socket.data.auth as
      | { sub: string; accountType: string; orgId: string | null }
      | undefined;

    if (!claims) {
      socket.disconnect(true);
      return;
    }

    const userRoom = `user:${claims.sub}`;
    await socket.join(userRoom);

    if (claims.accountType === "BRAND" && claims.orgId) {
      const isMember = await OrganizationModel.exists({
        _id: claims.orgId,
        "members.userId": claims.sub
      }).catch(() => null);

      if (isMember) {
        await socket.join(`org:${claims.orgId}`);
      }
    }

    logger.debug(
      { userId: claims.sub, orgId: claims.orgId, socketId: socket.id },
      "Socket.IO client connected and joined rooms"
    );
  });

  registerRealtimePublisher((payload) => {
    const rooms: string[] = [];
    for (const uid of payload.userIds ?? []) {
      rooms.push(`user:${uid}`);
    }
    for (const oid of payload.orgIds ?? []) {
      rooms.push(`org:${oid}`);
    }
    if (rooms.length === 0) return;
    io.to(rooms).emit(payload.event, payload.data);
  });

  return io;
}

export async function closeSocketGateway(io: SocketIOServer | null): Promise<void> {
  registerRealtimePublisher(null);
  if (!io) return;
  await new Promise<void>((resolve) => {
    io.close(() => resolve());
  });
}
