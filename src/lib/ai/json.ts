import type { ZodType } from "zod";

export function parseModelJson(text: string): unknown {
  const fenced = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(fenced);
}

export function toProviderSchema(schema: ZodType): Record<string, unknown> {
  const json = schema.toJSONSchema() as Record<string, unknown>;
  delete json.$schema;
  return json;
}
