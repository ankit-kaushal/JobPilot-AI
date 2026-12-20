import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { getPublicAIStatus, providerOrder, selectedProviderId } from "../src/lib/ai/config";
import { AIError } from "../src/lib/ai/errors";
import { generateObject } from "../src/lib/ai/generate";
import { requestJson } from "../src/lib/ai/http";
import { parseModelJson } from "../src/lib/ai/json";
import { createGeminiProvider } from "../src/lib/ai/providers/gemini";
import { createOllamaProvider } from "../src/lib/ai/providers/ollama";
import { RateLimiter } from "../src/lib/ai/rate-limit";
import type { ProviderRuntime } from "../src/lib/ai/types";
import { jobMatchSchema } from "../src/lib/validators/job-match";

const schema = z.object({ ok: z.literal(true) });

function runtime(fetchImpl: typeof fetch, maxAttempts = 3): ProviderRuntime {
  return {
    fetchImpl,
    sleep: async () => {},
    maxAttempts,
    rateLimitPerMinute: 100,
  };
}

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("AI configuration", () => {
  it("defaults to Gemini and keeps secrets out of the public status", () => {
    const env = {
      GEMINI_API_KEY: "test-gemini-key",
      GEMINI_MODEL: "configured-gemini-model",
      GROQ_API_KEY: "test-groq-key",
      OPENAI_API_KEY: "test-openai-key",
    };
    const status = getPublicAIStatus(env);

    expect(status.provider).toBe("gemini");
    expect(status.ready).toBe(true);
    expect(status.model).toBe("configured-gemini-model");
    expect(status.fallbacks).toEqual([]);
    expect(status.providers.ollama.requiresApiKey).toBe(false);
    expect(status.providers.openai.keySaved).toBe(true);
    expect(status.providers.openai.configured).toBe(false);
    expect(JSON.stringify(status)).not.toContain("test-gemini-key");
    expect(JSON.stringify(status)).not.toContain("test-groq-key");
    expect(JSON.stringify(status)).not.toContain("test-openai-key");
  });

  it("uses a shared model variable and lists what is missing", () => {
    const status = getPublicAIStatus({ AI_PROVIDER: "groq", AI_MODEL: "configured-groq-model" });
    expect(status.model).toBe("configured-groq-model");
    expect(status.missing).toEqual(["GROQ_API_KEY"]);
    expect(status.ready).toBe(false);
  });

  it("does not use OpenAI as an automatic backup", () => {
    const env = {
      AI_PROVIDER: "gemini",
      GEMINI_API_KEY: "test-gemini-key",
      GEMINI_MODEL: "configured-gemini-model",
      GROQ_API_KEY: "test-groq-key",
      GROQ_MODEL: "configured-groq-model",
      OLLAMA_MODEL: "configured-local-model",
      OPENAI_API_KEY: "test-openai-key",
      OPENAI_MODEL: "configured-openai-model",
    };

    expect(providerOrder(env)).toEqual(["gemini", "groq", "ollama"]);
    expect(providerOrder({ ...env, AI_FALLBACK_PROVIDERS: "openai" })).toEqual([
      "gemini",
      "openai",
    ]);
  });

  it("rejects an unknown provider", () => {
    expect(() => selectedProviderId({ AI_PROVIDER: "paid-only" })).toThrow(AIError);
  });
});

describe("structured output", () => {
  it("strips markdown fences before Zod validation", () => {
    expect(parseModelJson('```json\n{"matchScore":88}\n```')).toEqual({ matchScore: 88 });
  });

  it("rejects a structured match that does not fit the schema", () => {
    const parsed = jobMatchSchema.safeParse({
      matchScore: 140,
      skillMatch: 10,
      experienceMatch: 10,
      locationMatch: 10,
      seniorityMatch: 10,
      matchingSkills: [],
      missingSkills: [],
      recommendation: "Strong Match",
      reason: "Too high.",
    });
    expect(parsed.success).toBe(false);
  });

  it("asks the provider to correct invalid JSON once", async () => {
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      calls.push(body.contents.at(-1).parts[0].text);
      const payload = calls.length === 1 ? { ok: "no" } : { ok: true };
      return jsonResponse({
        candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
      });
    };

    const result = await generateObject(
      { schema, system: "Test", prompt: "Return ok." },
      {
        chain: [
          createGeminiProvider({
            model: "configured-gemini-model",
            apiKey: "test-gemini-key",
            runtime: runtime(fetchImpl),
            limiter: new RateLimiter(10, 60_000),
          }),
        ],
      },
    );

    expect(result.data).toEqual({ ok: true });
    expect(result.provider).toBe("gemini");
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("failed validation");
  });
});

describe("provider requests", () => {
  it("retries a rate limit and then accepts the response", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      if (calls < 3) return jsonResponse({ error: "slow down" }, 429, { "retry-after": "0" });
      return jsonResponse({ ok: true });
    };

    const body = await requestJson<{ ok: boolean }>({
      provider: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      init: { method: "POST" },
      runtime: runtime(fetchImpl),
      limiter: new RateLimiter(10, 60_000),
    });

    expect(body.ok).toBe(true);
    expect(calls).toBe(3);
  });

  it("does not retry rejected credentials", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      return jsonResponse({}, 401);
    };

    await expect(
      requestJson({
        provider: "openai",
        url: "https://api.openai.com/v1/chat/completions",
        init: { method: "POST" },
        runtime: runtime(fetchImpl),
        limiter: new RateLimiter(10, 60_000),
      }),
    ).rejects.toMatchObject({ code: "auth", retryable: false });
    expect(calls).toBe(1);
  });

  it("sends the Gemini key in a header and falls back to Groq", async () => {
    const seen: Array<{ url: string; authorization?: string; apiKey?: string }> = [];
    const fetchImpl: typeof fetch = async (url, init) => {
      const headers = new Headers(init?.headers);
      seen.push({
        url: String(url),
        authorization: headers.get("authorization") ?? undefined,
        apiKey: headers.get("x-goog-api-key") ?? undefined,
      });
      if (String(url).includes("generativelanguage")) return jsonResponse({}, 503);
      return jsonResponse({
        choices: [{ message: { content: JSON.stringify({ ok: true }) } }],
      });
    };
    const original = globalThis.fetch;
    globalThis.fetch = fetchImpl;

    try {
      const result = await generateObject(
        { schema, system: "Test", prompt: "Return ok." },
        {
          env: {
            AI_PROVIDER: "gemini",
            AI_MAX_ATTEMPTS: "1",
            AI_RATE_LIMIT_PER_MINUTE: "1000",
            GEMINI_API_KEY: "test-gemini-key",
            GEMINI_MODEL: "configured-gemini-model",
            GROQ_API_KEY: "test-groq-key",
            GROQ_MODEL: "configured-groq-model",
          },
        },
      );
      expect(result).toMatchObject({ provider: "groq", model: "configured-groq-model", data: { ok: true } });
    } finally {
      globalThis.fetch = original;
    }

    expect(seen[0]?.url).not.toContain("test-gemini-key");
    expect(seen[0]?.apiKey).toBe("test-gemini-key");
    expect(seen[1]?.authorization).toBe("Bearer test-groq-key");
  });

  it("calls local Ollama without an API key", async () => {
    let authorization: string | null = null;
    const fetchImpl: typeof fetch = async (_url, init) => {
      authorization = new Headers(init?.headers).get("authorization");
      return jsonResponse({ message: { content: JSON.stringify({ ok: true }) } });
    };
    const provider = createOllamaProvider({
      model: "configured-local-model",
      baseUrl: "http://localhost:11434",
      runtime: runtime(fetchImpl, 1),
      limiter: new RateLimiter(5, 60_000),
    });

    const result = await provider.generateText({
      messages: [{ role: "user", content: "hello" }],
      jsonSchema: { type: "object" },
    });

    expect(authorization).toBeNull();
    expect(result.provider).toBe("ollama");
  });

  it("stops when the local rate limit is exhausted", () => {
    const limiter = new RateLimiter(1, 60_000, () => 1_000);
    limiter.assert("gemini");
    expect(() => limiter.assert("gemini")).toThrow(AIError);
  });
});

describe("client boundary", () => {
  it("does not read provider keys from interface code", () => {
    const root = path.resolve(import.meta.dirname, "../src");
    const files = walk(path.join(root, "components")).concat(
      walk(path.join(root, "app")).filter((file) => !file.includes(`${path.sep}api${path.sep}`)),
    );
    const secrets = ["GEMINI_API_KEY", "GROQ_API_KEY", "OPENAI_API_KEY", "x-goog-api-key"];

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const secret of secrets) {
        expect(source, file).not.toContain(secret);
      }
    }
  });
});

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return full.endsWith(".ts") || full.endsWith(".tsx") ? [full] : [];
  });
}
