import path from "path";
import dotenv from "dotenv";
import { z } from "zod";

function booleanFromEnv(defaultValue: boolean) {
  return z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val, ctx) => {
      if (val === undefined || val === "") return defaultValue;
      if (typeof val === "boolean") return val;
      const normalized = val.trim().toLowerCase();
      if (normalized === "true" || normalized === "1") return true;
      if (normalized === "false" || normalized === "0") return false;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Expected boolean ("true" | "false" | "1" | "0"), received "${val}"`
      });
      return z.NEVER;
    });
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  API_ORIGIN: z.string().url().default("http://localhost:4000"),
  SHORT_LINK_BASE_URL: z.string().url().default("http://localhost:4000"),
  JWT_SECRET: z
    .string({ required_error: "JWT_SECRET is required" })
    .min(16, "JWT_SECRET must be at least 16 characters"),
  MONGODB_URI: z
    .string({ required_error: "MONGODB_URI is required" })
    .regex(/^mongodb(\+srv)?:\/\//, "MONGODB_URI must start with mongodb:// or mongodb+srv://"),
  REDIS_URL: z
    .string({ required_error: "REDIS_URL is required" })
    .regex(/^rediss?:\/\//, "REDIS_URL must start with redis:// or rediss://"),

  R2_ACCOUNT_ID: z.string().default(""),
  R2_ACCESS_KEY_ID: z.string().default(""),
  R2_SECRET_ACCESS_KEY: z.string().default(""),
  R2_BUCKET: z.string().default("verve-media"),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(500).default(100),

  YOUTUBE_API_KEY: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  RESEND_FROM_EMAIL: z
    .string()
    .optional()
    .transform((v) => v?.trim() || "Verve Protocol <onboarding@resend.dev>"),
  ENABLE_INSTAGRAM: booleanFromEnv(false),

  VERIFY_INTERVAL_MS: z.coerce.number().int().min(1000).default(86_400_000),
  VERIFY_CONFIRM_DELAY_MS: z.coerce.number().int().min(1000).default(60_000),
  WATCHDOG_INTERVAL_MS: z.coerce.number().int().min(1000).default(21_600_000),

  TDS_RATE: z.coerce.number().min(0).max(1).default(0.1),
  DEMO_MODE: booleanFromEnv(false)
});

export type AppEnv = z.infer<typeof EnvSchema>;

/** Validates a raw environment map and throws a concise startup error on failure. */
export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const result = EnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid Verve backend environment configuration:\n${formatted}`);
  }
  return result.data;
}

let cachedEnv: AppEnv | null = null;

/** Loads `.env` files once (if present) and returns strictly validated backend config. */
export function loadEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  dotenv.config({ path: path.resolve(process.cwd(), ".env") });
  dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });

  cachedEnv = parseEnv(process.env);
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
