/** Provider dispatcher: resolves settings + vault keys, streams with retry. */

import type { ProviderId, PublicSettings, StreamEvent } from "../../types";
import { buildPrompt, type BuiltPrompt } from "../prompts";
import { RefineErrorImpl, isRetryable } from "../errors";
import { withRetry } from "../retry";
import { getApiKey } from "../settings";
import { streamOpenAI } from "./openai";
import { streamAnthropic } from "./anthropic";
import { streamOllama } from "./ollama";

export interface RefineStreamOptions {
  provider?: ProviderId;
  settings: PublicSettings;
  mode: Parameters<typeof buildPrompt>[0];
  text: string;
  signal: AbortSignal;
  onEvent: (event: StreamEvent) => void;
}

const DEFAULT_MAX_RETRIES = 3;

export async function refineWithRetry(options: RefineStreamOptions): Promise<string> {
  const provider = options.provider ?? options.settings.provider;
  const prompt: BuiltPrompt = buildPrompt(options.mode, options.text);
  const cfg = options.settings.providers[provider];
  const apiKey = provider === "ollama" ? "" : await getApiKey(provider);

  if (provider !== "ollama" && !apiKey) {
    throw new RefineErrorImpl(
      "NO_API_KEY",
      `No API key configured for ${provider}. Open REdefined options.`,
      false,
    );
  }

  const emit = options.onEvent;
  let retriesUsed = 0;
  const maxRetries = DEFAULT_MAX_RETRIES;

  emit({ type: "start" });

  const fullText = await withRetry(
    () => {
      const controller = new AbortController();
      const onAbort = () => controller.abort();
      options.signal.addEventListener("abort", onAbort);
      const base = {
        baseUrl: cfg.baseUrl ?? "",
        model: cfg.model,
        prompt,
        signal: controller.signal,
        onText: (delta: string) => emit({ type: "chunk", text: delta }),
      };
      const run =
        provider === "openai"
          ? streamOpenAI({ ...base, apiKey: apiKey as string })
          : provider === "anthropic"
            ? streamAnthropic({ ...base, apiKey: apiKey as string })
            : streamOllama(base);
      return run.finally(() => options.signal.removeEventListener("abort", onAbort));
    },
    {
      maxRetries,
      baseDelayMs: 1000,
      maxDelayMs: 16000,
      shouldRetry: (error) => {
        if (options.signal.aborted) return false;
        return error instanceof RefineErrorImpl && isRetryable(error.code);
      },
      onRetry: (_error, attempt, delayMs) => {
        retriesUsed = attempt;
        emit({
          type: "error",
          code: "NETWORK",
          message: `retry ${attempt}/${maxRetries} in ${Math.round(delayMs / 1000)}s`,
          retryable: true,
        });
      },
    },
  );

  emit({ type: "done", fullText });
  return fullText;
}
