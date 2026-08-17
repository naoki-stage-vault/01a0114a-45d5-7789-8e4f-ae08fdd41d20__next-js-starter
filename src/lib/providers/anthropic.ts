/** Anthropic Messages API with SSE streaming. */

import type { BuiltPrompt } from "../prompts";
import { RefineErrorImpl, classifyHttpStatus } from "../errors";
import { parseSSE, parseDataJson } from "./sse";

interface AnthropicChunk {
  type?: string;
  delta?: { type?: string; text?: string };
}

export async function streamAnthropic(req: {
  baseUrl: string;
  apiKey: string;
  model: string;
  prompt: BuiltPrompt;
  signal: AbortSignal;
  onText: (delta: string) => void;
  timeoutMs?: number;
}): Promise<string> {
  const url = `${req.baseUrl.replace(/\/$/, "")}/messages`;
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
      headers: {
        "content-type": "application/json",
        "x-api-key": req.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: req.model,
        max_tokens: 4096,
        stream: true,
        temperature: req.prompt.temperature,
        system: req.prompt.system,
        messages: [{ role: "user", content: req.prompt.user }],
      }),
      signal: controller.signal,
    });

    if (!res.ok || !res.body) {
      const bodyText = await res.text().catch(() => "");
      if (res.status === 429) {
        throw new RefineErrorImpl("RATE_LIMIT", bodyText.slice(0, 200) || "Rate limited", true);
      }
      throw classifyHttpStatus(res.status);
    }

    bumpIdle();
    for await (const line of parseSSE(res.body)) {
      bumpIdle();
      const json = parseDataJson<AnthropicChunk>(line.data);
      if (!json) continue;
      if (json.type === "content_block_delta" && json.delta?.type === "text_delta" && json.delta.text) {
        full += json.delta.text;
        req.onText(json.delta.text);
      }
      if (json.type === "error") {
        throw new RefineErrorImpl("INVALID_RESPONSE", "Anthropic stream error", false);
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
