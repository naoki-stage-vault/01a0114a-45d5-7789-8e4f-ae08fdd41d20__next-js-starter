/** Shared types for REdefined. Used by the Next pages, the service worker and
 *  the content script (all compiled separately but from this single source). */

/** Refinement modes exposed in the context menu. */
export type Mode = "structured" | "concise" | "expand" | "code" | "ticket";

export const MODES: Mode[] = ["structured", "concise", "expand", "code", "ticket"];

export const MODE_LABELS: Record<Mode, string> = {
  structured: "Structured prompt",
  concise: "Concise version",
  expand: "Expand with context",
  code: "Code / debug",
  ticket: "Ticket",
};

/** Supported LLM providers. */
export type ProviderId = "openai" | "anthropic" | "ollama";

export const PROVIDERS: ProviderId[] = ["openai", "anthropic", "ollama"];

export interface ProviderConfig {
  /** API key. Kept in the encrypted vault, never in plain storage or code. */
  apiKey?: string;
  /** Model identifier, e.g. "gpt-4o-mini", "claude-3-5-haiku-latest", "llama3.2". */
  model: string;
  /** Custom base URL (OpenAI-compatible endpoints, Ollama). */
  baseUrl?: string;
}

/** Non-secret, user-editable settings. */
export interface PublicSettings {
  provider: ProviderId;
  defaultMode: Mode;
  theme: "light" | "dark" | "system";
  locale: "en" | "es";
  telemetry: boolean;
  /** Hostnames (no scheme/path) where REdefined stays disabled. */
  excludedDomains: string[];
  providers: Record<ProviderId, ProviderConfig>;
}

export const DEFAULT_EXCLUDED_DOMAINS = [
  "gmail.com",
  "mail.google.com",
  "outlook.com",
  "yahoo.com",
  "proton.me",
  "protonmail.com",
  "icloud.com",
  "chase.com",
  "bankofamerica.com",
  "wellsfargo.com",
  "citibank.com",
  "hsbc.com",
  "capitalone.com",
  "santander.com",
  "bbva.com",
];

export const DEFAULT_SETTINGS: PublicSettings = {
  provider: "openai",
  defaultMode: "structured",
  theme: "system",
  locale: "en",
  telemetry: false,
  excludedDomains: [...DEFAULT_EXCLUDED_DOMAINS],
  providers: {
    openai: { model: "gpt-4o-mini", baseUrl: "https://api.openai.com/v1" },
    anthropic: { model: "claude-3-5-haiku-latest", baseUrl: "https://api.anthropic.com/v1" },
    ollama: { model: "llama3.2", baseUrl: "http://localhost:11434" },
  },
};

/** Error codes surfaced in the overlay UI. */
export type ErrorCode =
  | "NO_API_KEY"
  | "UNAUTHORIZED"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "SERVER_ERROR"
  | "NETWORK"
  | "INVALID_RESPONSE"
  | "UNKNOWN";

export interface RefineError {
  code: ErrorCode;
  message: string;
  retryable: boolean;
}

/** Events streamed from the service worker to the overlay. */
export type StreamEvent =
  | { type: "start" }
  | { type: "chunk"; text: string }
  | { type: "done"; fullText: string }
  | { type: "error"; code: ErrorCode; message: string; retryable: boolean };

/** Messages sent from content script / popup to the service worker. */
export type RuntimeMessage =
  | { type: "REFINE"; mode: Mode }
  | { type: "REFINE_TAB"; mode: Mode }
  | { type: "GET_CURRENT_TAB" }
  | { type: "TOGGLE_CURRENT_SITE"; excluded: boolean };

export interface TabInfo {
  id?: number;
  url?: string;
  title?: string;
  hostname: string;
  excluded: boolean;
}

/** A history entry persisted in IndexedDB. */
export interface HistoryEntry {
  id: string;
  ts: number;
  url: string;
  title: string;
  mode: Mode;
  provider: ProviderId;
  original: string;
  refined: string;
}
