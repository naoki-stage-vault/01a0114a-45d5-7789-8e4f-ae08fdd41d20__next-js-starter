/** Ollama /api/chat with NDJSON streaming (local mode). */

import type { BuiltPrompt } from "../prompts";
import { RefineErrorImpl } from "../errors";

interface OllamaChunk {
  message?: { content?: string };
  done?: boolean;
  error?: string;
}

export async function streamOllama(req: {
  baseUrl: string;
  model: string;
  prompt: BuiltPrompt;
  signal: AbortSignal;
  onText: (delta: string) => void;
  timeoutMs?: number;
}): Promise<string> {
  const url = `${req.baseUrl.replace(/\/$/, "")}/api/chat`;
  const timeout = req.timeoutMs ?? 60_000;

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  req.signal.addEventListener("abort", onAbort);

  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let full = "";

  const bumpIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => controller.abort(), timeout);
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: req.model,
        stream: true,
        messages: [
          { role: "system", content: req.prompt.system },
          { role: "user", content: req.prompt.user },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok || !res.body) {
      const bodyText = await res.text().catch(() => "");
      if (res.status === 429) {
        throw new RefineErrorImpl("RATE_LIMIT", bodyText.slice(0, 200) || "Rate limited", true);
      }
      if (res.status === 404) {
        throw new RefineErrorImpl("INVALID_RESPONSE", `Model not found on Ollama: ${req.model}`, false);
      }
      throw new RefineErrorImpl(
        "SERVER_ERROR",
        `Ollama HTTP ${res.status}${bodyText ? `: ${bodyText.slice(0, 200)}` : ""}`,
        true,
      );
    }

    bumpIdle();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        bumpIdle();
        let json: OllamaChunk;
        try {
          json = JSON.parse(line) as OllamaChunk;
        } catch {
          continue;
        }
        if (json.error) {
          throw new RefineErrorImpl("INVALID_RESPONSE", json.error, false);
        }
        const delta = json.message?.content;
        if (delta) {
          full += delta;
          req.onText(delta);
        }
        if (json.done) break;
      }
    }
    clearTimeout(idleTimer);
    if (!full) {
      throw new RefineErrorImpl("INVALID_RESPONSE", "Empty completion", false);
    }
    return full;
  } catch (error) {
    if (error instanceof RefineErrorImpl) throw error;
    if (req.signal.aborted || controller.signal.aborted) {
      throw new RefineErrorImpl("TIMEOUT", "Request aborted (timeout)", true, error);
    }
    throw new RefineErrorImpl("NETWORK", String(error), true, error);
  } finally {
    clearTimeout(idleTimer);
    req.signal.removeEventListener("abort", onAbort);
  }
}
