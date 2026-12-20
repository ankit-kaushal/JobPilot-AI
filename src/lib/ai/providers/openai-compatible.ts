import { AIError } from "@/lib/ai/errors";
import { requestJson } from "@/lib/ai/http";
import { RateLimiter } from "@/lib/ai/rate-limit";
import type {
  AIProvider,
  AIProviderId,
  GenerateTextRequest,
  ProviderRuntime,
} from "@/lib/ai/types";

interface ChatResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

export function createOpenAICompatibleProvider(options: {
  id: Extract<AIProviderId, "groq" | "openai">;
  model: string;
  apiKey: string;
  baseUrl: string;
  runtime: ProviderRuntime;
  limiter: RateLimiter;
}): AIProvider {
  return {
    id: options.id,
    model: options.model,
    async generateText(request: GenerateTextRequest) {
      const payload = await requestJson<ChatResponse>({
        provider: options.id,
        url: `${options.baseUrl.replace(/\/$/, "")}/chat/completions`,
        runtime: options.runtime,
        limiter: options.limiter,
        init: {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${options.apiKey}`,
          },
          body: JSON.stringify({
            model: options.model,
            temperature: request.temperature,
            messages: request.messages,
            response_format: request.jsonSchema ? { type: "json_object" } : undefined,
          }),
        },
      });

      const text = payload.choices?.[0]?.message?.content?.trim();
      if (!text) {
        throw new AIError(`${options.id} returned an empty response.`, {
          code: "invalid_response",
          provider: options.id,
          retryable: false,
        });
      }

      return { text, provider: options.id, model: options.model };
    },
  };
}
