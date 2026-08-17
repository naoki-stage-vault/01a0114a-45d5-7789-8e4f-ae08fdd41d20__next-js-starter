/** OpenAI-compatible chat completions with SSE streaming. */

import type { BuiltPrompt } from "../prompts";
import { RefineErrorImpl, classifyHttpStatus } from "../errors";
import { parseSSE, parseDataJson } from "./sse";

export interface ProviderRequest {
  baseUrl: string;
  apiKey: string;
  model: string;
  prompt: BuiltPrompt;
  signal: AbortSignal;
  /** Called with each incremental text delta. */
  onText: (delta: string) => void;
  timeoutMs?: number;
}

export async function streamOpenAI(req: ProviderRequest): Promise<string> {
  const url = `${req.baseUrl.replace(/\/$/, "")}/chat/completions`;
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
        authorization: `Bearer ${req.apiKey}`,
      },
      body: JSON.stringify({
        model: req.model,
        stream: true,
        temperature: req.prompt.temperature,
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
      throw classifyHttpStatus(res.status);
    }

    bumpIdle();
    for await (const line of parseSSE(res.body)) {
      bumpIdle();
      const json = parseDataJson<{ choices?: { delta?: { content?: string } }[] }>(line.data);
      if (!json) continue;
      const delta = json.choices?.[0]?.delta?.content;
      if (delta) {
        full += delta;
        req.onText(delta);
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
