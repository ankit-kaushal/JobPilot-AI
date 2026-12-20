import type { ZodType } from "zod";
import { providerOrder, readRuntime, type EnvSource } from "@/lib/ai/config";
import { AIError } from "@/lib/ai/errors";
import { parseModelJson, toProviderSchema } from "@/lib/ai/json";
import { createProviderChain } from "@/lib/ai/providers/create";
import type { AIProvider, AIProviderId } from "@/lib/ai/types";

export interface GenerateObjectRequest<T> {
  schema: ZodType<T>;
  system: string;
  prompt: string;
  temperature?: number;
}

export interface GenerateObjectResult<T> {
  data: T;
  provider: AIProviderId;
  model: string;
}

export interface GenerateObjectDeps {
  env?: EnvSource;
  chain?: AIProvider[];
}

const FACT_RULE =
  "Use only facts present in the source material. Never invent employers, dates, skills, projects, achievements, or metrics.";

async function complete<T>(
  provider: AIProvider,
  request: GenerateObjectRequest<T>,
  schema: Record<string, unknown>,
): Promise<T> {
  const messages = [
    { role: "system" as const, content: `${request.system}\n\n${FACT_RULE}` },
    {
      role: "user" as const,
      content: `${request.prompt}\n\nReturn only JSON matching this schema:\n${JSON.stringify(schema)}`,
    },
  ];

  const first = await provider.generateText({
    messages,
    temperature: request.temperature ?? 0.2,
    jsonSchema: schema,
  });
  const parsed = parseAndValidate(provider, request.schema, first.text);
  if (parsed.success) return parsed.data;

  const second = await provider.generateText({
    messages: [
      ...messages,
      { role: "assistant", content: first.text },
      {
        role: "user",
        content: `That JSON failed validation: ${parsed.error}. Return only corrected JSON.`,
      },
    ],
    temperature: 0,
    jsonSchema: schema,
  });
  const corrected = parseAndValidate(provider, request.schema, second.text);
  if (corrected.success) return corrected.data;

  throw new AIError(corrected.error, {
    code: "invalid_response",
    provider: provider.id,
    retryable: false,
  });
}

function parseAndValidate<T>(
  provider: AIProvider,
  schema: ZodType<T>,
  text: string,
): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.safeParse(parseModelJson(text));
    if (result.success) return { success: true, data: result.data };
    return { success: false, error: result.error.issues.map((issue) => issue.message).join("; ") };
  } catch {
    return {
      success: false,
      error: `${provider.id} did not return valid JSON.`,
    };
  }
}

export async function generateObject<T>(
  request: GenerateObjectRequest<T>,
  deps: GenerateObjectDeps = {},
): Promise<GenerateObjectResult<T>> {
  const env = deps.env ?? process.env;
  const runtime = readRuntime(env);
  const chain = deps.chain ?? createProviderChain(env, runtime, providerOrder(env));
  if (chain.length === 0) {
    throw new AIError("No AI provider is configured.", {
      code: "config",
      provider: "none",
      retryable: false,
    });
  }

  const schema = toProviderSchema(request.schema);
  const failures: string[] = [];

  for (const provider of chain) {
    try {
      const data = await complete(provider, request, schema);
      return { data, provider: provider.id, model: provider.model };
    } catch (error) {
      const message = error instanceof Error ? error.message : "The provider failed.";
      failures.push(`${provider.id}: ${message}`);
      if (error instanceof AIError && error.code === "config") throw error;
    }
  }

  throw new AIError(failures.join(" "), {
    code: "unavailable",
    provider: chain[0]?.id ?? "none",
    retryable: false,
  });
}
