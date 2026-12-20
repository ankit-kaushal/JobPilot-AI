import type { AIProviderId } from "@/lib/ai/types";

export type AIErrorCode =
  | "config"
  | "auth"
  | "rate_limit"
  | "unavailable"
  | "invalid_response";

export class AIError extends Error {
  readonly code: AIErrorCode;
  readonly provider: AIProviderId | "none";
  readonly retryable: boolean;
  readonly status?: number;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    options: {
      code: AIErrorCode;
      provider: AIProviderId | "none";
      retryable: boolean;
      status?: number;
      retryAfterMs?: number;
    },
  ) {
    super(message);
    this.name = "AIError";
    this.code = options.code;
    this.provider = options.provider;
    this.retryable = options.retryable;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
  }
}

export function redactSecrets(value: string): string {
  return value
    .replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/gsk_[A-Za-z0-9]+/g, "[redacted]")
    .replace(/AIza[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/AQ\.[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/(api[_-]?key|authorization|bearer)\s*[:=]\s*\S+/gi, "$1=[redacted]");
}
