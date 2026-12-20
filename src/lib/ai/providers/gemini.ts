import { AIError } from "@/lib/ai/errors";
import { requestJson } from "@/lib/ai/http";
import { RateLimiter } from "@/lib/ai/rate-limit";
import type {
  AIProvider,
  ChatMessage,
  GenerateTextRequest,
  ProviderRuntime,
} from "@/lib/ai/types";

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

function geminiContents(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));
}

export function createGeminiProvider(options: {
  model: string;
  apiKey: string;
  runtime: ProviderRuntime;
  limiter: RateLimiter;
}): AIProvider {
  return {
    id: "gemini",
    model: options.model,
    async generateText(request: GenerateTextRequest) {
      const system = request.messages
        .filter((message) => message.role === "system")
        .map((message) => message.content)
        .join("\n\n");
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.model)}:generateContent`;
      const payload = await requestJson<GeminiResponse>({
        provider: "gemini",
        url,
        runtime: options.runtime,
        limiter: options.limiter,
        init: {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": options.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: system ? { parts: [{ text: system }] } : undefined,
            contents: geminiContents(request.messages),
            generationConfig: {
              temperature: request.temperature,
              responseMimeType: request.jsonSchema ? "application/json" : undefined,
              responseJsonSchema: request.jsonSchema,
            },
          }),
        },
      });

      const text = payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();
      if (!text) {
        throw new AIError("Gemini returned an empty response.", {
          code: "invalid_response",
          provider: "gemini",
          retryable: false,
        });
      }

      return { text, provider: "gemini", model: options.model };
    },
  };
}
