/** Typed errors for the LLM layer + retry classification. */

import type { ErrorCode, RefineError } from "../types";

export class RefineErrorImpl extends Error implements RefineError {
  code: ErrorCode;
  retryable: boolean;
  constructor(code: ErrorCode, message: string, retryable: boolean, cause?: unknown) {
    super(message);
    this.name = "RefineError";
    this.code = code;
    this.retryable = retryable;
    if (cause !== undefined) this.cause = cause;
  }
}

export const RETRYABLE: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "NETWORK",
  "RATE_LIMIT",
  "SERVER_ERROR",
  "TIMEOUT",
]);

export function isRetryable(code: ErrorCode): boolean {
  return RETRYABLE.has(code);
}

export function classifyHttpStatus(status: number): RefineError {
  switch (status) {
    case 401:
    case 403:
      return new RefineErrorImpl("UNAUTHORIZED", `HTTP ${status}`, false);
    case 408:
      return new RefineErrorImpl("TIMEOUT", `HTTP ${status}`, true);
    case 429:
      return new RefineErrorImpl("RATE_LIMIT", `HTTP ${status}`, true);
    default:
      return status >= 500
        ? new RefineErrorImpl("SERVER_ERROR", `HTTP ${status}`, true)
        : new RefineErrorImpl("UNKNOWN", `HTTP ${status}`, false);
  }
}
