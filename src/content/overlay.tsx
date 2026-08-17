/** The REdefined overlay: mounted inside a Shadow DOM on the host page.
 *
 *  Accessibility: rendered inside a role=dialog with aria-modal, focus is
 *  trapped while open, Esc closes, and the panel is fully keyboard
 *  navigable. Tailwind styles are injected via adoptedStyleSheets.
 */

import React, { useEffect, useRef, useState } from "react";
import type { Mode } from "../../types";
import { t, type Locale } from "../../lib/i18n";
import { useStream } from "../stream";
import { DiffView } from "../../ui/components/diff";
import { Button, ErrorBanner, Spinner } from "../../ui/components/ui";
import {
  captureSelection,
  replaceSelection,
  type CapturedSelection,
  type ReplaceResult,
} from "./selection";

export interface OverlayProps {
  mode: Mode;
  locale: Locale;
  onClose: () => void;
}

type PanelState = "loading" | "ready" | "error";

export function Overlay({ mode, locale, onClose }: OverlayProps) {
  const [cap, setCap] = useState<CapturedSelection | null>(null);
  const [status, setStatus] = useState<PanelState>("loading");
  const [replaceInfo, setReplaceInfo] = useState<ReplaceResult | null>(null);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const prevFocus = useRef<Element | null>(null);

  // Capture the selection on mount.
  useEffect(() => {
    const captured = captureSelection();
    setCap(captured);
    if (!captured) setStatus((s) => (s === "loading" ? "error" : s));
    prevFocus.current = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      (prevFocus.current as HTMLElement | null)?.focus?.();
    };
  }, []);

  const { state, retry } = useStream(mode, cap?.text ?? "");

  useEffect(() => {
    if (state.status === "done") setStatus("ready");
    else if (state.status === "error") setStatus("error");
  }, [state.status]);

  // Focus trap while open.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const focusables = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const noSelection = status === "loading" && !cap;

  const handleReplace = async () => {
    if (!cap || state.status !== "done") return;
    const result = await replaceSelection(cap, editing ? editText : state.text);
    setReplaceInfo(result);
    if (result.ok && !result.readonly) onClose();
  };

  const handleCopy = async () => {
    const text = editing ? editText : state.text;
    try {
      await navigator.clipboard.writeText(text);
      setReplaceInfo({ ok: true, copied: true, readonly: false });
    } catch {
      setReplaceInfo({ ok: false, copied: false, readonly: false });
    }
  };

  const readyText = editing ? editText : state.text;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t(locale, "overlayTitle")}
      tabIndex={-1}
      className="redefined-overlay fixed inset-0 z-[2147483647] flex items-center justify-center bg-black/40 p-4 font-sans outline-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white text-zinc-900 shadow-2xl dark:bg-zinc-900 dark:text-zinc-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{t(locale, "overlayTitle")}</span>
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {mode}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
            aria-label={t(locale, "overlayClose")}
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {noSelection ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              {t(locale, "overlayNoSelection")}
            </p>
          ) : state.status === "streaming" || state.status === "error" && !state.text ? (
            <div className="flex items-center gap-3 py-8">
              {state.status === "streaming" ? (
                <Spinner
                  label={
                    state.retrying
                      ? `${t(locale, "overlayStreamingRetry", {
                          n: state.retrying,
                          m: 3,
                        })}`
                      : t(locale, "overlayStreaming")
                  }
                />
              ) : (
                <ErrorBanner
                  message={
                    state.error
                      ? state.error.message || t(locale, "errUnknown")
                      : t(locale, "errUnknown")
                  }
                  onRetry={retry}
                />
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <DiffView
                original={cap?.text ?? ""}
                refined={readyText}
                mode={mode}
                onViewChange={() => setReplaceInfo(null)}
              />
              {editing ? (
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={8}
                  className="w-full rounded-md border border-zinc-300 p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
                  aria-label="Refined text (editable)"
                />
              ) : null}
              {replaceInfo?.copied && replaceInfo.readonly ? (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {t(locale, "overlayReadonlyCopied")}
                </p>
              ) : replaceInfo?.copied ? (
                <p className="text-xs text-green-700 dark:text-green-400">
                  {t(locale, "overlayCopied")}
                </p>
              ) : replaceInfo && !replaceInfo.ok ? (
                <p className="text-xs text-red-700 dark:text-red-400">
                  {t(locale, "overlayReplaceFailed")}
                </p>
              ) : null}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <Button
            variant="primary"
            disabled={status !== "ready"}
            onClick={handleReplace}
            title={t(locale, "overlayReplace")}
          >
            {t(locale, "overlayReplace")}
          </Button>
          <Button variant="ghost" disabled={status !== "ready"} onClick={handleCopy}>
            {t(locale, "overlayCopy")}
          </Button>
          <Button
            variant="ghost"
            disabled={state.status !== "done"}
            onClick={() => retry()}
          >
            {t(locale, "overlayRegenerate")}
          </Button>
          <Button
            variant="ghost"
            disabled={state.status !== "done"}
            onClick={() => {
              setEditing((v) => !v);
              setEditText(state.text);
            }}
          >
            {editing ? t(locale, "overlayCancelEdit") : t(locale, "overlayEdit")}
          </Button>
          {editing ? (
            <Button variant="primary" onClick={handleReplace}>
              {t(locale, "overlaySaveEdited")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
