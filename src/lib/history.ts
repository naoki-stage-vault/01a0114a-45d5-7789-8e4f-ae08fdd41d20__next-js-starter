/** IndexedDB-backed local history with search, clear and JSON export. */

import type { HistoryEntry, Mode, ProviderId } from "../types";

const DB_NAME = "redefined";
const DB_VERSION = 1;
const STORE = "history";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("ts", "ts");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function newHistoryEntry(input: {
  mode: Mode;
  provider: ProviderId;
  original: string;
  refined: string;
  url: string;
  title: string;
  /** Optional timestamp override (tests). Defaults to Date.now(). */
  ts?: number;
}): HistoryEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    ts: input.ts ?? Date.now(),
    mode: input.mode,
    provider: input.provider,
    original: input.original,
    refined: input.refined,
    url: input.url,
    title: input.title,
  };
}

async function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => db.close();
    t.onerror = () => reject(t.error);
  });
}

export async function addHistoryEntry(entry: HistoryEntry): Promise<void> {
  await tx("readwrite", (store) => store.put(entry));
}

export async function getAllHistory(limit = 50): Promise<HistoryEntry[]> {
  const db = await openDB();
  return new Promise<HistoryEntry[]>((resolve, reject) => {
    const t = db.transaction(STORE, "readonly");
    const store = t.objectStore(STORE);
    const req = store.index("ts").openCursor(null, "prev");
    const out: HistoryEntry[] = [];
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor && out.length < limit) {
        out.push(cursor.value as HistoryEntry);
        cursor.continue();
      } else {
        // Entries can share the same millisecond timestamp; break ties by id
        // so ordering is deterministic.
        out.sort((a, b) => (b.ts - a.ts) || (a.id < b.id ? 1 : -1));
        resolve(out);
      }
    };
    req.onerror = () => reject(req.error);
    t.oncomplete = () => db.close();
  });
}

export async function searchHistory(query: string, limit = 50): Promise<HistoryEntry[]> {
  const all = await getAllHistory(500);
  const q = query.trim().toLowerCase();
  if (!q) return all.slice(0, limit);
  return all
    .filter(
      (e) =>
        e.original.toLowerCase().includes(q) ||
        e.refined.toLowerCase().includes(q) ||
        e.url.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q),
    )
    .slice(0, limit);
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  await tx("readwrite", (store) => store.delete(id));
}

export async function clearHistory(): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const t = db.transaction(STORE, "readwrite");
    t.objectStore(STORE).clear();
    t.oncomplete = () => {
      db.close();
      resolve();
    };
    t.onerror = () => reject(t.error);
  });
}

export async function exportHistoryJson(): Promise<string> {
  const entries = await getAllHistory(1000);
  return JSON.stringify({ exportedAt: new Date().toISOString(), count: entries.length, entries }, null, 2);
}
