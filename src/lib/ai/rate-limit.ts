import { AIError } from "@/lib/ai/errors";
import type { AIProviderId } from "@/lib/ai/types";

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  assert(provider: AIProviderId): void {
    if (this.limit <= 0) return;

    const current = this.now();
    const recent = (this.hits.get(provider) ?? []).filter(
      (timestamp) => current - timestamp < this.windowMs,
    );

    if (recent.length >= this.limit) {
      const retryAfterMs = Math.max(1, this.windowMs - (current - recent[0]));
      throw new AIError("The local AI rate limit was reached.", {
        code: "rate_limit",
        provider,
        retryable: true,
        retryAfterMs,
      });
    }

    recent.push(current);
    this.hits.set(provider, recent);
  }
}
