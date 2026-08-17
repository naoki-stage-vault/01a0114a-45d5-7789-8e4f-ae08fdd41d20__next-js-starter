/** Diff view: renders original vs refined with insertions (green) and
 *  deletions (red) highlighted, plus a plain side-by-side mode. */

import React from "react";
import { computeDiff, type DiffSegment } from "../../lib/diff";
import type { Mode } from "../../types";
import { SegmentedTabs } from "./ui";

type ViewMode = "side" | "diff";

function DiffText({ segments }: { segments: DiffSegment[] }) {
  return (
    <>
      {segments.map((s, i) => {
        switch (s.op) {
          case "insert":
            return (
              <ins
                key={i}
                className="rounded bg-green-200/70 px-px text-green-900 no-underline dark:bg-green-900/60 dark:text-green-100"
              >
                {s.text}
              </ins>
            );
          case "delete":
            return (
              <del
                key={i}
                className="rounded bg-red-200/70 px-px text-red-900 line-through dark:bg-red-900/60 dark:text-red-100"
              >
                {s.text}
              </del>
            );
          default:
            return <span key={i}>{s.text}</span>;
        }
      })}
    </>
  );
}

export function DiffView({
  original,
  refined,
  mode,
  onViewChange,
}: {
  original: string;
  refined: string;
  mode: Mode;
  onViewChange: (v: ViewMode) => void;
}) {
  const [view, setView] = React.useState<ViewMode>("side");
  const segments = React.useMemo(() => computeDiff(original, refined), [original, refined]);

  return (
    <div className="flex flex-col gap-2">
      <SegmentedTabs
        options={["side", "diff"] as const}
        value={view}
        onChange={(v) => {
          setView(v);
          onViewChange(v);
        }}
        labels={{ side: "Side by side", diff: "Diff" }}
      />
      {view === "diff" ? (
        <div className="max-h-64 overflow-auto rounded-md border border-zinc-200 p-3 text-sm leading-relaxed dark:border-zinc-700">
          <DiffText segments={segments} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Original
            </div>
            <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-zinc-200 p-3 text-sm leading-relaxed dark:border-zinc-700">
              {original}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Refined
            </div>
            <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-zinc-200 bg-zinc-50 p-3 text-sm leading-relaxed dark:border-zinc-700 dark:bg-zinc-800/50">
              {refined}
            </div>
          </div>
        </div>
      )}
      <div className="text-xs text-zinc-500 dark:text-zinc-400">
        Mode: <span className="font-medium">{mode}</span>
      </div>
    </div>
  );
}
