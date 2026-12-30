import { fork } from "child_process";
import http from "http";
import type { AddressInfo } from "net";
import autocannon from "autocannon";
import { Types } from "mongoose";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { connectRedis, disconnectRedis, getRedis } from "../src/db/redis";
import { buildUtmRedirectUrl } from "../src/modules/attribution/attribution.service";
import {
  createInMemoryAttributionStore,
  createRedisAttributionStore
} from "../src/modules/attribution/attribution.store";

const BENCH_SLUG = "bench001";

async function startBenchmarkServerProcess() {
  const env = parseEnv({
    NODE_ENV: "production",
    PORT: "4000",
    WEB_ORIGIN: "http://localhost:3000",
    API_ORIGIN: "http://localhost:4000",
    SHORT_LINK_BASE_URL: "http://localhost:4000",
    JWT_SECRET: "benchmark-secret-key-at-least-16-chars",
    MONGODB_URI: "mongodb://127.0.0.1:27017/verve_bench",
    REDIS_URL: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID || "benchmark-r2-account",
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || "benchmark-r2-key",
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || "benchmark-r2-secret"
  });

  const useLiveRedis = process.env.BENCHMARK_USE_LIVE_REDIS === "true";
  const store = useLiveRedis
    ? createRedisAttributionStore(getRedis)
    : createInMemoryAttributionStore();

  if (useLiveRedis) {
    await connectRedis(env.REDIS_URL);
  }

  const campaignId = new Types.ObjectId().toString();
  const collaborationId = new Types.ObjectId().toString();

  await store.setSlug(
    BENCH_SLUG,
    {
      collaborationId,
      campaignId,
      targetUrl: "https://skincareco.in/glow-serum",
      redirectUrl: buildUtmRedirectUrl("https://skincareco.in/glow-serum", campaignId, BENCH_SLUG)
    },
    3600
  );

  const app = createApp({
    env,
    attributionStore: store,
    redirectRateThresholdPerMin: 0
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const port = (server.address() as AddressInfo).port;
  process.send?.({ type: "ready", port, useLiveRedis });

  const shutdown = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (useLiveRedis) {
      await disconnectRedis();
    }
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
}

async function runBenchmark() {
  const child = fork(__filename, ["--server"], {
    execArgv: process.execArgv,
    stdio: ["inherit", "inherit", "inherit", "ipc"]
  });

  const readyMsg = await new Promise<{ port: number; useLiveRedis: boolean }>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out starting benchmark server")), 15_000);
    child.on("message", (msg: { type?: string; port?: number; useLiveRedis?: boolean }) => {
      if (msg?.type === "ready" && typeof msg.port === "number") {
        clearTimeout(timer);
        resolve({ port: msg.port, useLiveRedis: Boolean(msg.useLiveRedis) });
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Benchmark server exited prematurely with code ${code}`));
    });
  });

  const targetEndpoint = `http://127.0.0.1:${readyMsg.port}/r/${BENCH_SLUG}`;

  try {
    // 1.5s JIT & connection-pool warmup
    await autocannon({
      url: targetEndpoint,
      connections: 20,
      duration: 2
    });

    // Measured 5s run under 25 concurrent connections (separate server OS process)
    const result = await autocannon({
      url: targetEndpoint,
      connections: 25,
      duration: 5
    });

    const summary = {
      mode: readyMsg.useLiveRedis ? "redis" : "in-memory-cache",
      endpoint: "/r/:slug",
      connections: 25,
      durationSec: result.duration,
      totalRequests: result.requests.total,
      requestsPerSecAvg: Math.round(result.requests.average),
      errors: result.errors,
      timeouts: result.timeouts,
      status3xx: result["3xx"],
      latencyMs: {
        average: result.latency.average,
        p50: result.latency.p50,
        p90: result.latency.p90,
        p97_5: result.latency.p97_5,
        p99: result.latency.p99,
        max: result.latency.max
      },
      meetsUnder25msTarget: result.latency.p97_5 < 25
    };

    console.log(JSON.stringify(summary, null, 2));

    if (result.errors > 0 || result.timeouts > 0) {
      throw new Error(`Benchmark recorded errors=${result.errors}, timeouts=${result.timeouts}`);
    }
    if (result.latency.p97_5 >= 25) {
      throw new Error(`p97.5 latency ${result.latency.p97_5}ms exceeded 25ms SLA`);
    }
  } finally {
    child.kill("SIGTERM");
  }
}

const entry = process.argv.includes("--server")
  ? startBenchmarkServerProcess()
  : runBenchmark();

entry.catch((err) => {
  console.error("Redirect benchmark failed:", err);
  process.exit(1);
});
