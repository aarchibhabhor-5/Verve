import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env";

const VALID_ENV = {
  JWT_SECRET: "super-secure-verve-secret-1234",
  MONGODB_URI: "mongodb://127.0.0.1:27017/verve",
  REDIS_URL: "redis://127.0.0.1:6379"
};

describe("parseEnv (Step 0.1 fail-fast Zod validation)", () => {
  it("parses a minimal valid configuration and applies spec defaults", () => {
    const env = parseEnv(VALID_ENV);

    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(4000);
    expect(env.WEB_ORIGIN).toBe("http://localhost:3000");
    expect(env.MAX_UPLOAD_MB).toBe(100);
    expect(env.ENABLE_INSTAGRAM).toBe(false);
    expect(env.DEMO_MODE).toBe(false);
    expect(env.TDS_RATE).toBe(0.1);
    expect(env.VERIFY_INTERVAL_MS).toBe(86_400_000);
    expect(env.VERIFY_CONFIRM_DELAY_MS).toBe(60_000);
    expect(env.WATCHDOG_INTERVAL_MS).toBe(21_600_000);
  });

  it("correctly parses string booleans including 'false'", () => {
    const env = parseEnv({
      ...VALID_ENV,
      DEMO_MODE: "false",
      ENABLE_INSTAGRAM: "true"
    });

    expect(env.DEMO_MODE).toBe(false);
    expect(env.ENABLE_INSTAGRAM).toBe(true);
  });

  it("fails fast when required JWT_SECRET, MONGODB_URI, or REDIS_URL are missing", () => {
    expect(() => parseEnv({})).toThrowError(/Invalid Verve backend environment configuration/);
  });

  it("fails fast when JWT_SECRET is too short or booleans/URIs are malformed", () => {
    expect(() =>
      parseEnv({
        JWT_SECRET: "short",
        MONGODB_URI: "postgres://invalid",
        REDIS_URL: "http://invalid",
        DEMO_MODE: "maybe"
      })
    ).toThrowError(/JWT_SECRET.*MONGODB_URI.*REDIS_URL|Invalid Verve backend environment configuration/s);
  });
});
