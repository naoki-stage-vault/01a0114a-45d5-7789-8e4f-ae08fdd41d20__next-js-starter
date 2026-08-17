import { describe, expect, it } from "vitest";
import { computeDiff, diffStats } from "./diff";

describe("computeDiff", () => {
  it("returns all-equal for identical text", () => {
    const segments = computeDiff("hello world", "hello world");
    expect(segments.every((s) => s.op === "equal")).toBe(true);
    expect(segments.reduce((acc, s) => acc + s.text, "")).toBe("hello world");
  });

  it("flags insertions and deletions", () => {
    const segments = computeDiff("abc", "axc");
    const ops = segments.map((s) => s.op);
    expect(ops).toContain("delete");
    expect(ops).toContain("insert");
  });

  it("reconstructs original and refined from segments", () => {
    const original = "the quick brown fox";
    const refined = "the quick red fox";
    const segments = computeDiff(original, refined);
    const fromOriginal = segments
      .filter((s) => s.op !== "insert")
      .map((s) => s.text)
      .join("");
    const fromRefined = segments
      .filter((s) => s.op !== "delete")
      .map((s) => s.text)
      .join("");
    expect(fromOriginal).toBe(original);
    expect(fromRefined).toBe(refined);
  });
});

describe("diffStats", () => {
  it("counts inserted and deleted characters", () => {
    const segments = computeDiff("aaa bbb", "aaa ccc");
    const stats = diffStats(segments);
    expect(stats.deletions).toBeGreaterThan(0);
    expect(stats.insertions).toBeGreaterThan(0);
  });
});
