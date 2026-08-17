/** Diff helpers built on diff-match-patch. */

import { diff_match_patch, DIFF_EQUAL, DIFF_INSERT, DIFF_DELETE } from "diff-match-patch";

export type DiffOp = "equal" | "insert" | "delete";

export interface DiffSegment {
  op: DiffOp;
  text: string;
}

const dmp = new diff_match_patch();

export function computeDiff(original: string, refined: string): DiffSegment[] {
  const ops = dmp.diff_main(original, refined);
  dmp.diff_cleanupSemantic(ops);
  return ops.map(([op, text]) => ({
    op: op === DIFF_INSERT ? "insert" : op === DIFF_DELETE ? "delete" : "equal",
    text,
  }));
}

export function diffStats(segments: DiffSegment[]): {
  insertions: number;
  deletions: number;
} {
  let insertions = 0;
  let deletions = 0;
  for (const s of segments) {
    if (s.op === "insert") insertions += s.text.length;
    else if (s.op === "delete") deletions += s.text.length;
  }
  return { insertions, deletions };
}

/** Render a diff as React-safe segments with explicit keys. */
export function segmentsWithKeys(segments: DiffSegment[]): (DiffSegment & { key: string })[] {
  return segments.map((s, i) => ({ ...s, key: `${i}-${s.op}` }));
}
