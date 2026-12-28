import mongoose from "mongoose";
import type { HealthDependencyState } from "@verve/shared";
import { logger } from "../config/logger";

/** Connects Mongoose with fast server selection timeout and structured status logging. */
export async function connectMongo(uri: string): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  mongoose.set("strictQuery", true);

  mongoose.connection.on("error", (err) => {
    logger.error({ err }, "MongoDB connection error");
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000
  });

  logger.info("Connected to MongoDB");
  return mongoose;
}

/** Disconnects Mongoose gracefully during shutdown. */
export async function disconnectMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info("MongoDB disconnected gracefully");
  }
}

/** Performs an active MongoDB admin ping to report health and round-trip latency. */
export async function pingMongo(): Promise<HealthDependencyState> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { status: "down", detail: "MongoDB not connected" };
  }

  const startedAt = Date.now();
  try {
    await mongoose.connection.db.admin().ping();
    return { status: "up", latencyMs: Date.now() - startedAt };
  } catch (err) {
    return {
      status: "down",
      detail: err instanceof Error ? err.message : "MongoDB ping failed"
    };
  }
}
