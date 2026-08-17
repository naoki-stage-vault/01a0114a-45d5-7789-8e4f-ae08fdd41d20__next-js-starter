import { describe, expect, it } from "vitest";
import { classifyHttpStatus, isRetryable } from "./errors";

describe("classifyHttpStatus", () => {
  it("maps auth failures to UNAUTHORIZED (non-retryable)", () => {
    const err = classifyHttpStatus(401);
    expect(err.code).toBe("UNAUTHORIZED");
    expect(err.retryable).toBe(false);
  });

  it("maps 429 to RATE_LIMIT (retryable)", () => {
    const err = classifyHttpStatus(429);
    expect(err.code).toBe("RATE_LIMIT");
    expect(isRetryable(err.code)).toBe(true);
  });

  it("maps 5xx to SERVER_ERROR (retryable)", () => {
    const err = classifyHttpStatus(503);
    expect(err.code).toBe("SERVER_ERROR");
    expect(isRetryable(err.code)).toBe(true);
  });
});
