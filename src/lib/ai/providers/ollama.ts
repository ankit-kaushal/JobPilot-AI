import { AIError } from "@/lib/ai/errors";
import { requestJson } from "@/lib/ai/http";
import { RateLimiter } from "@/lib/ai/rate-limit";
import type { AIProvider, GenerateTextRequest, ProviderRuntime } from "@/lib/ai/types";

interface OllamaResponse {
  message?: { content?: string };
}

export function createOllamaProvider(options: {
  model: string;
  baseUrl: string;
  runtime: ProviderRuntime;
  limiter: RateLimiter;
}): AIProvider {
  return {
    id: "ollama",
    model: options.model,
    async generateText(request: GenerateTextRequest) {
      const payload = await requestJson<OllamaResponse>({
        provider: "ollama",
        url: `${options.baseUrl.replace(/\/$/, "")}/api/chat`,
        runtime: options.runtime,
        limiter: options.limiter,
        init: {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            model: options.model,
            stream: false,
            messages: request.messages,
            format: request.jsonSchema ?? "json",
            options: request.temperature === undefined ? undefined : { temperature: request.temperature },
          }),
        },
      });

      const text = payload.message?.content?.trim();
      if (!text) {
        throw new AIError("Ollama returned an empty response.", {
          code: "invalid_response",
          provider: "ollama",
          retryable: false,
        });
      }

      return { text, provider: "ollama", model: options.model };
    },
  };
}
