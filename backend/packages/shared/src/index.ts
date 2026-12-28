import { z } from "zod";

export * from "./enums";
export * from "./transitions";
export * from "./currency";
export * from "./schemas";

export const ApiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional()
  })
});

export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>;

export interface HealthDependencyState {
  status: "up" | "down";
  latencyMs?: number;
  detail?: string;
}

export interface HealthCheckResponse {
  ok: boolean;
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  uptimeSec: number;
  dependencies: {
    mongo: HealthDependencyState;
    redis: HealthDependencyState;
  };
}
