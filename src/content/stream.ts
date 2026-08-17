/** Streaming bridge: content script <-> service worker over a runtime port. */

import { useEffect, useRef, useState, useCallback } from "react";
import type { Mode, StreamEvent } from "../types";

export type StreamStatus = "streaming" | "done" | "error";

export interface StreamState {
  status: StreamStatus;
  text: string;
  error: { code: string; message: string; retryable: boolean } | null;
  /** Number of retries the service worker reported while backing off. */
  retrying: number | null;
}

export function useStream(mode: Mode, text: string) {
  const [state, setState] = useState<StreamState>({
    status: "streaming",
    text: "",
    error: null,
    retrying: null,
  });
  const portRef = useRef<chrome.runtime.Port | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const start = useCallback(() => {
    portRef.current?.disconnect();
    const port = chrome.runtime.connect({ name: "redefined-stream" });
    portRef.current = port;
    setState({ status: "streaming", text: "", error: null, retrying: null });

    port.onMessage.addListener((event: StreamEvent) => {
      switch (event.type) {
        case "chunk":
          setState((s) => ({ ...s, text: s.text + event.text }));
          break;
        case "done":
          setState((s) => ({ ...s, status: "done", text: event.fullText }));
          break;
        case "error": {
          if (event.retryable) {
            setState((s) => ({ ...s, retrying: (s.retrying ?? 0) + 1 }));
          } else {
            setState((s) => ({ ...s, status: "error", error: event }));
          }
          break;
        }
        default:
          break;
      }
    });
    port.onDisconnect.addListener(() => {
      const current = stateRef.current;
      if (current.status === "streaming") {
        setState((s) => ({
          ...s,
          status: "error",
          error: { code: "NETWORK", message: "disconnected", retryable: true },
        }));
      }
    });
    port.postMessage({ type: "start", mode, text });
  }, [mode, text]);

  useEffect(() => {
    start();
    return () => portRef.current?.disconnect();
  }, [start]);

  return { state, retry: start };
}
