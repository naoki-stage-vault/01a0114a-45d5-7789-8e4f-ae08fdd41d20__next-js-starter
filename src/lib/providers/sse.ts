/** Streaming response parsing for SSE (OpenAI, Anthropic) and NDJSON (Ollama). */

export interface StreamLine {
  data: string;
  event?: string;
}

export async function* parseSSE(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<StreamLine> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let eventName: string | undefined;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // SSE events are separated by a blank line.
      let sep: number;
      while ((sep = buffer.search(/\r?\n\r?\n/)) !== -1) {
        const rawEvent = buffer.slice(0, sep);
        buffer = buffer.slice(sep + (buffer[sep] === "\r" ? 4 : 2));
        const lines = rawEvent.split(/\r?\n/);
        const dataLines: string[] = [];
        for (const line of lines) {
          if (line.startsWith("event:")) eventName = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
          // lines starting with ":" are comments, ignored.
        }
        if (dataLines.length > 0) {
          yield { data: dataLines.join("\n"), event: eventName };
          eventName = undefined;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** Parse one SSE data payload as JSON, tolerating the "[DONE]" sentinel. */
export function parseDataJson<T>(data: string): T | null {
  if (!data || data === "[DONE]") return null;
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}
