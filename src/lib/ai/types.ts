import type { AI_PROVIDERS } from "@/config/domain";

export type AIProviderId = (typeof AI_PROVIDERS)[number];

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerateTextRequest {
  messages: ChatMessage[];
  temperature?: number;
  jsonSchema?: Record<string, unknown>;
}

export interface GenerateTextResult {
  text: string;
  provider: AIProviderId;
  model: string;
}

export interface AIProvider {
  readonly id: AIProviderId;
  readonly model: string;
  generateText(request: GenerateTextRequest): Promise<GenerateTextResult>;
}

export interface ProviderRuntime {
  fetchImpl: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  maxAttempts: number;
  rateLimitPerMinute: number;
}
