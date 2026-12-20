import { AI_PROVIDERS } from "@/config/domain";
import { AIError } from "@/lib/ai/errors";
import type { AIProviderId, ProviderRuntime } from "@/lib/ai/types";

export type EnvSource = Record<string, string | undefined>;

const MODEL_ENV: Record<AIProviderId, string> = {
  gemini: "GEMINI_MODEL",
  groq: "GROQ_MODEL",
  ollama: "OLLAMA_MODEL",
  openai: "OPENAI_MODEL",
};

const KEY_ENV: Record<Exclude<AIProviderId, "ollama">, string> = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openai: "OPENAI_API_KEY",
};

export interface ResolvedProvider {
  id: AIProviderId;
  model: string;
  apiKey?: string;
  baseUrl?: string;
}

export interface PublicProviderState {
  configured: boolean;
  requiresApiKey: boolean;
  keySaved: boolean;
  model: string | null;
}

export interface PublicAIStatus {
  provider: AIProviderId;
  ready: boolean;
  model: string | null;
  missing: string[];
  fallbacks: AIProviderId[];
  providers: Record<AIProviderId, PublicProviderState>;
}

export function assertServer(): void {
  if (typeof window !== "undefined") {
    throw new Error("AI configuration is only available on the server.");
  }
}

export function isProviderId(value: string): value is AIProviderId {
  return (AI_PROVIDERS as readonly string[]).includes(value);
}

export function selectedProviderId(env: EnvSource = process.env): AIProviderId {
  const raw = env.AI_PROVIDER?.trim().toLowerCase() || "gemini";
  if (!isProviderId(raw)) {
    throw new AIError(
      `AI_PROVIDER must be one of: ${AI_PROVIDERS.join(", ")}.`,
      { code: "config", provider: "none", retryable: false },
    );
  }
  return raw;
}

export function resolveModel(id: AIProviderId, env: EnvSource): string | null {
  const specific = env[MODEL_ENV[id]]?.trim();
  if (specific) return specific;
  const shared = env.AI_MODEL?.trim();
  return shared || null;
}

function apiKeyFor(id: AIProviderId, env: EnvSource): string | null {
  if (id === "ollama") return null;
  return env[KEY_ENV[id]]?.trim() || null;
}

export function missingProviderSettings(id: AIProviderId, env: EnvSource): string[] {
  const missing: string[] = [];
  if (!resolveModel(id, env)) missing.push(`${MODEL_ENV[id]} or AI_MODEL`);
  if (id !== "ollama" && !apiKeyFor(id, env)) missing.push(KEY_ENV[id]);
  return missing;
}

export function resolveProvider(id: AIProviderId, env: EnvSource): ResolvedProvider {
  const missing = missingProviderSettings(id, env);
  if (missing.length > 0) {
    throw new AIError(`Set ${missing.join(" and ")} before using the ${id} provider.`, {
      code: "config",
      provider: id,
      retryable: false,
    });
  }

  const model = resolveModel(id, env);
  if (!model) {
    throw new AIError(`Set ${MODEL_ENV[id]} or AI_MODEL.`, {
      code: "config",
      provider: id,
      retryable: false,
    });
  }

  if (id === "ollama") {
    return {
      id,
      model,
      baseUrl: (env.OLLAMA_BASE_URL?.trim() || "http://localhost:11434").replace(/\/$/, ""),
    };
  }

  return { id, model, apiKey: apiKeyFor(id, env) ?? undefined };
}

function fallbackIds(primary: AIProviderId, env: EnvSource): AIProviderId[] {
  const raw = env.AI_FALLBACK_PROVIDERS;
  const requested = raw === undefined
    ? (["groq", "ollama"] as const)
    : raw.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);

  return requested.filter((value): value is AIProviderId => {
    return value !== primary && isProviderId(value) && missingProviderSettings(value, env).length === 0;
  });
}

export function providerOrder(env: EnvSource = process.env): AIProviderId[] {
  const primary = selectedProviderId(env);
  return [primary, ...fallbackIds(primary, env)];
}

export function getPublicAIStatus(env: EnvSource = process.env): PublicAIStatus {
  assertServer();
  const provider = selectedProviderId(env);
  const missing = missingProviderSettings(provider, env);

  const providers = Object.fromEntries(
    AI_PROVIDERS.map((id) => {
      const model = resolveModel(id, env);
      const keySaved = id === "ollama" ? false : Boolean(apiKeyFor(id, env));
      return [
        id,
        {
          configured: missingProviderSettings(id, env).length === 0,
          requiresApiKey: id !== "ollama",
          keySaved,
          model,
        },
      ];
    }),
  ) as Record<AIProviderId, PublicProviderState>;

  return {
    provider,
    ready: missing.length === 0,
    model: resolveModel(provider, env),
    missing,
    fallbacks: fallbackIds(provider, env),
    providers,
  };
}

export function readRuntime(env: EnvSource = process.env): ProviderRuntime {
  const attempts = Number(env.AI_MAX_ATTEMPTS);
  const rate = Number(env.AI_RATE_LIMIT_PER_MINUTE);
  return {
    fetchImpl: fetch,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    maxAttempts: Number.isFinite(attempts) && attempts > 0 ? Math.floor(attempts) : 3,
    rateLimitPerMinute: Number.isFinite(rate) && rate >= 0 ? Math.floor(rate) : 30,
  };
}

export function assertNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  if (/sk-|gsk_|AIza|AQ\./.test(serialized)) {
    throw new AIError("AI status included a secret and was blocked.", {
      code: "config",
      provider: "none",
      retryable: false,
    });
  }
}
