/** Selection capture and replacement inside the host page.
 *
 *  Replacement strategy (per spec):
 *  1. Selection API + synthetic InputEvent with inputType
 *     "insertReplacementText" so React/Vue/Angular controlled inputs stay in
 *     sync (the framework observes the input event).
 *  2. document.execCommand("insertText") as fallback, which keeps native undo
 *     working in editors that do not support the manual path.
 *  3. Read-only fields: copy to clipboard and let the overlay report it.
 */

export interface CapturedSelection {
  text: string;
  kind: "input" | "textarea" | "editable" | "selection";
  element: HTMLElement | null;
  range: Range | null;
  start: number;
  end: number;
}

export interface ReplaceResult {
  ok: boolean;
  copied: boolean;
  readonly: boolean;
}

export function captureSelection(): CapturedSelection | null {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    const start = active.selectionStart ?? 0;
    const end = active.selectionEnd ?? 0;
    if (end > start) {
      return {
        kind: active instanceof HTMLTextAreaElement ? "textarea" : "input",
        text: active.value.slice(start, end),
        element: active,
        range: null,
        start,
        end,
      };
    }
  }

  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  const text = range.toString();
  if (!text.trim()) return null;
  return {
    kind: "selection",
    text,
    element: (range.commonAncestorContainer?.parentElement ?? null) as HTMLElement | null,
    range,
    start: 0,
    end: 0,
  };
}

function findEditableAncestor(el: HTMLElement | null): HTMLElement | null {
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body) {
    if (cur.isContentEditable) return cur;
    cur = cur.parentElement;
  }
  return null;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function copyOnlyResult(text: string): Promise<ReplaceResult> {
  return copyText(text).then(
    (copied) => ({ ok: true, copied, readonly: true }),
    () => ({ ok: false, copied: false, readonly: true }),
  );
}

export async function replaceSelection(
  cap: CapturedSelection,
  newText: string,
): Promise<ReplaceResult> {
  if (!cap.text) return { ok: false, copied: false, readonly: false };

  // --- Inputs / textareas -------------------------------------------------
  if (cap.kind === "input" || cap.kind === "textarea") {
    const el = cap.element as HTMLInputElement | HTMLTextAreaElement;
    if (el.readOnly || el.disabled) return copyOnlyResult(newText);
    el.focus();
    try {
      el.setSelectionRange(cap.start, cap.end);
      el.setRangeText(newText, cap.start, cap.end, "end");
      el.dispatchEvent(
        new InputEvent("input", {
          inputType: "insertReplacementText",
          data: newText,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
      return { ok: true, copied: false, readonly: false };
    } catch {
      // Fallback: execCommand (undoable in native editors).
      try {
        el.setSelectionRange(cap.start, cap.end);
        if (document.execCommand("insertText", false, newText)) {
          return { ok: true, copied: false, readonly: false };
        }
      } catch {
        /* fall through */
      }
      return copyOnlyResult(newText);
    }
  }

  // --- contentEditable ------------------------------------------------------
  const editableEl = findEditableAncestor(cap.element);
  if (editableEl && cap.range) {
    try {
      const range = cap.range.cloneRange();
      range.deleteContents();
      const node = document.createTextNode(newText);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      editableEl.dispatchEvent(
        new InputEvent("input", {
          inputType: "insertReplacementText",
          data: newText,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
      return { ok: true, copied: false, readonly: false };
    } catch {
      try {
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(cap.range.cloneRange());
        if (document.execCommand("insertText", false, newText)) {
          return { ok: true, copied: false, readonly: false };
        }
      } catch {
        /* fall through */
      }
      return copyOnlyResult(newText);
    }
  }

  // --- Not editable: copy instead. -----------------------------------------
  return copyOnlyResult(newText);
}
