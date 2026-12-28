import pino from "pino";

/** Creates a structured pino logger silent under unit test unless overridden. */
export function createLogger(nodeEnv: string = process.env.NODE_ENV ?? "development") {
  return pino({
    name: "verve-api",
    level: nodeEnv === "test" ? "silent" : nodeEnv === "production" ? "info" : "debug",
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "password",
        "passwordHash",
        "jwtSecret"
      ],
      censor: "[REDACTED]"
    }
  });
}

export const logger = createLogger();
