import { resolveProvider, type EnvSource, type ResolvedProvider } from "@/lib/ai/config";
import { RateLimiter } from "@/lib/ai/rate-limit";
import type { AIProvider, AIProviderId, ProviderRuntime } from "@/lib/ai/types";
import { createGeminiProvider } from "@/lib/ai/providers/gemini";
import { createOllamaProvider } from "@/lib/ai/providers/ollama";
import { createOpenAICompatibleProvider } from "@/lib/ai/providers/openai-compatible";

const limiters = new Map<number, RateLimiter>();

function limiterFor(runtime: ProviderRuntime): RateLimiter {
  const existing = limiters.get(runtime.rateLimitPerMinute);
  if (existing) return existing;
  const limiter = new RateLimiter(runtime.rateLimitPerMinute, 60_000);
  limiters.set(runtime.rateLimitPerMinute, limiter);
  return limiter;
}

export function createProvider(
  config: ResolvedProvider,
  runtime: ProviderRuntime,
  limiter = limiterFor(runtime),
): AIProvider {
  if (config.id === "gemini") {
    return createGeminiProvider({
      model: config.model,
      apiKey: config.apiKey ?? "",
      runtime,
      limiter,
    });
  }

  if (config.id === "ollama") {
    return createOllamaProvider({
      model: config.model,
      baseUrl: config.baseUrl ?? "http://localhost:11434",
      runtime,
      limiter,
    });
  }

  const baseUrl = config.id === "groq"
    ? "https://api.groq.com/openai/v1"
    : "https://api.openai.com/v1";

  return createOpenAICompatibleProvider({
    id: config.id,
    model: config.model,
    apiKey: config.apiKey ?? "",
    baseUrl,
    runtime,
    limiter,
  });
}

export function createProviderChain(
  env: EnvSource,
  runtime: ProviderRuntime,
  order: AIProviderId[],
): AIProvider[] {
  return order.map((id) => createProvider(resolveProvider(id, env), runtime));
}
