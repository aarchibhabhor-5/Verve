import { describe, expect, it } from "vitest";
import { ApiErrorEnvelopeSchema } from "../src";

describe("@verve/shared package scaffold", () => {
  it("validates standard error envelopes", () => {
    const parsed = ApiErrorEnvelopeSchema.safeParse({
      error: {
        code: "NOT_FOUND",
        message: "Route not found"
      }
    });
    expect(parsed.success).toBe(true);
  });
});
