import { AIError, redactSecrets } from "@/lib/ai/errors";
import { RateLimiter } from "@/lib/ai/rate-limit";
import { withRetry } from "@/lib/ai/retry";
import type { AIProviderId, ProviderRuntime } from "@/lib/ai/types";

export interface ProviderCall {
  provider: AIProviderId;
  url: string;
  init: RequestInit;
  runtime: ProviderRuntime;
  limiter: RateLimiter;
}

function retryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);
  const date = Date.parse(header);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - Date.now());
}

function classifyStatus(
  provider: AIProviderId,
  status: number,
  retryAfter: string | null,
): AIError {
  if (status === 429) {
    return new AIError("The AI provider rate limit was reached.", {
      code: "rate_limit",
      provider,
      retryable: true,
      status,
      retryAfterMs: retryAfterMs(retryAfter),
    });
  }

  if (status === 401 || status === 403) {
    return new AIError("The AI provider rejected the credentials.", {
      code: "auth",
      provider,
      retryable: false,
      status,
    });
  }

  if (status >= 500) {
    return new AIError("The AI provider was unavailable.", {
      code: "unavailable",
      provider,
      retryable: true,
      status,
    });
  }

  return new AIError("The AI provider rejected the request.", {
    code: "invalid_response",
    provider,
    retryable: false,
    status,
  });
}

export async function requestJson<T>(call: ProviderCall): Promise<T> {
  return withRetry(async () => {
    call.limiter.assert(call.provider);

    let response: Response;
    try {
      response = await call.runtime.fetchImpl(call.url, call.init);
    } catch (error) {
      const reason = error instanceof Error ? redactSecrets(error.message) : "network error";
      const local = call.provider === "ollama" ? " Start Ollama and check OLLAMA_BASE_URL." : "";
      throw new AIError(`Could not reach the ${call.provider} provider.${local} ${reason}`.trim(), {
        code: "unavailable",
        provider: call.provider,
        retryable: true,
      });
    }

    if (!response.ok) {
      throw classifyStatus(
        call.provider,
        response.status,
        response.headers.get("retry-after"),
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new AIError("The AI provider returned a response that was not JSON.", {
        code: "invalid_response",
        provider: call.provider,
        retryable: false,
      });
    }
  }, {
    attempts: call.runtime.maxAttempts,
    sleep: call.runtime.sleep,
  });
}
