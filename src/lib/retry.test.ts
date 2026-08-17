import { describe, expect, it, vi } from "vitest";
import { backoffDelay, withRetry } from "./retry";

describe("backoffDelay", () => {
  it("grows exponentially but caps at maxDelayMs", () => {
    expect(backoffDelay(0, 1000, 16000)).toBeLessThan(1000);
    expect(backoffDelay(10, 1000, 16000)).toBeLessThanOrEqual(16000);
    expect(backoffDelay(10, 1000, 16000)).toBeGreaterThanOrEqual(0);
  });
});

describe("withRetry", () => {
  it("returns the value on first success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await withRetry(fn, {
      maxRetries: 3,
      baseDelayMs: 1,
      maxDelayMs: 10,
      sleep: () => Promise.resolve(),
    });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries until success and reports attempts", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue("recovered");
    const onRetry = vi.fn();
    const result = await withRetry(fn, {
      maxRetries: 3,
      baseDelayMs: 1,
      maxDelayMs: 10,
      sleep: () => Promise.resolve(),
      onRetry,
    });
    expect(result).toBe("recovered");
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("gives up after maxRetries and rethrows", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("boom"));
    await expect(
      withRetry(fn, {
        maxRetries: 2,
        baseDelayMs: 1,
        maxDelayMs: 10,
        sleep: () => Promise.resolve(),
      }),
    ).rejects.toThrow("boom");
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it("stops early when shouldRetry returns false", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("fatal"));
    await expect(
      withRetry(fn, {
        maxRetries: 5,
        baseDelayMs: 1,
        maxDelayMs: 10,
        sleep: () => Promise.resolve(),
        shouldRetry: () => false,
      }),
    ).rejects.toThrow("fatal");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
