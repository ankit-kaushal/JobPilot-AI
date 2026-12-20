import { AIError } from "@/lib/ai/errors";

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: {
    attempts: number;
    sleep: (ms: number) => Promise<void>;
  },
): Promise<T> {
  const attempts = Math.max(1, options.attempts);
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const canRetry =
        error instanceof AIError && error.retryable && attempt < attempts;
      if (!canRetry) throw error;

      const delay = error.retryAfterMs ?? Math.min(8_000, 250 * 2 ** (attempt - 1));
      await options.sleep(delay);
    }
  }

  throw lastError;
}
