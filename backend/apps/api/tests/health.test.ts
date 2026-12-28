import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";

const TEST_ENV = parseEnv({
  NODE_ENV: "test",
  PORT: "4000",
  WEB_ORIGIN: "http://localhost:3000",
  API_ORIGIN: "http://localhost:4000",
  SHORT_LINK_BASE_URL: "http://localhost:4000",
  JWT_SECRET: "test-jwt-secret-key-at-least-16-chars",
  MONGODB_URI: "mongodb://127.0.0.1:27017/verve_test",
  REDIS_URL: "redis://127.0.0.1:6379"
});

describe("Express core & GET /health (Step 0.3)", () => {
  it("returns 200 OK when Mongo and Redis are healthy", async () => {
    const app = createApp({
      env: TEST_ENV,
      healthDeps: {
        checkMongo: async () => ({ status: "up", latencyMs: 3 }),
        checkRedis: async () => ({ status: "up", latencyMs: 1 })
      }
    });

    const res = await request(app)
      .get("/health")
      .set("Origin", "http://localhost:3000");

    expect(res.status).toBe(200);
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-request-id"]).toBeTruthy();
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(res.body).toMatchObject({
      ok: true,
      status: "ok",
      service: "verve-api",
      dependencies: {
        mongo: { status: "up", latencyMs: 3 },
        redis: { status: "up", latencyMs: 1 }
      }
    });
  });

  it("returns 503 degraded when Redis or Mongo is down", async () => {
    const app = createApp({
      env: TEST_ENV,
      healthDeps: {
        checkMongo: async () => ({ status: "up", latencyMs: 2 }),
        checkRedis: async () => ({ status: "down", detail: "Redis not connected" })
      }
    });

    const res = await request(app).get("/health");

    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
    expect(res.body.status).toBe("degraded");
    expect(res.body.dependencies.redis.status).toBe("down");
  });

  it("preserves incoming X-Request-Id and formats unknown routes cleanly", async () => {
    const app = createApp({ env: TEST_ENV });

    const res = await request(app)
      .get("/api/v1/does-not-exist")
      .set("X-Request-Id", "req-correlation-123");

    expect(res.status).toBe(404);
    expect(res.headers["x-request-id"]).toBe("req-correlation-123");
    expect(res.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route GET /api/v1/does-not-exist does not exist"
      }
    });
  });
});
