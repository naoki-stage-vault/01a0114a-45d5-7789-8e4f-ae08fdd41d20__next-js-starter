import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  addHistoryEntry,
  clearHistory,
  deleteHistoryEntry,
  exportHistoryJson,
  getAllHistory,
  newHistoryEntry,
  searchHistory,
} from "./history";

const base = {
  mode: "structured" as const,
  provider: "openai" as const,
  url: "https://example.com/page",
  title: "Example",
};

describe("history (IndexedDB)", () => {
  it("adds and lists entries newest-first", async () => {
    await clearHistory();
    const a = newHistoryEntry({ ...base, ts: 1_000, original: "one", refined: "ONE" });
    const b = newHistoryEntry({ ...base, ts: 2_000, original: "two", refined: "TWO" });
    await addHistoryEntry(a);
    await addHistoryEntry(b);
    const all = await getAllHistory();
    expect(all.map((e) => e.refined)).toEqual(["TWO", "ONE"]);
  });

  it("searches by refined/original text", async () => {
    await clearHistory();
    await addHistoryEntry(newHistoryEntry({ ...base, original: "alpha beta", refined: "ALPHA" }));
    await addHistoryEntry(newHistoryEntry({ ...base, original: "gamma", refined: "delta" }));
    const hits = await searchHistory("alpha");
    expect(hits).toHaveLength(1);
    expect(hits[0].refined).toBe("ALPHA");
  });

  it("deletes a single entry", async () => {
    await clearHistory();
    const entry = newHistoryEntry({ ...base, original: "x", refined: "y" });
    await addHistoryEntry(entry);
    await deleteHistoryEntry(entry.id);
    expect(await getAllHistory()).toHaveLength(0);
  });

  it("clears everything", async () => {
    await clearHistory();
    await addHistoryEntry(newHistoryEntry({ ...base, original: "1", refined: "2" }));
    await clearHistory();
    expect(await getAllHistory()).toHaveLength(0);
  });

  it("exports JSON with entries", async () => {
    await clearHistory();
    await addHistoryEntry(newHistoryEntry({ ...base, original: "orig", refined: "ref" }));
    const json = await exportHistoryJson();
    const parsed = JSON.parse(json);
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0].refined).toBe("ref");
  });
});
