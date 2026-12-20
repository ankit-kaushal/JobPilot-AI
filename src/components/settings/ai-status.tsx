import { AI_PROVIDERS } from "@/config/domain";
import { getPublicAIStatus } from "@/lib/ai/config";
import { AIError } from "@/lib/ai/errors";

const LABELS: Record<(typeof AI_PROVIDERS)[number], string> = {
  gemini: "Google Gemini",
  groq: "Groq",
  ollama: "Ollama",
  openai: "OpenAI",
};

export function AiStatus() {
  let status: ReturnType<typeof getPublicAIStatus> | null = null;
  let message: string | null = null;

  try {
    status = getPublicAIStatus();
  } catch (error) {
    message = error instanceof AIError ? error.message : "AI configuration is invalid.";
  }

  if (!status) {
    return (
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">AI provider</h2>
        <p className="mt-2 text-sm text-muted">{message}</p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-base font-semibold">AI provider</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        {LABELS[status.provider]} is selected
        {status.model ? ` with model ${status.model}` : ""}. Keys stay on the server.
        Ollama can run locally without an API key.
      </p>
      {status.ready ? (
        <p className="mt-3 text-sm">The selected provider is ready.</p>
      ) : (
        <p className="mt-3 text-sm">
          Still needed: {status.missing.join(", ")}.
        </p>
      )}
      {status.fallbacks.length > 0 ? (
        <p className="mt-2 text-sm text-muted">
          If it fails, the server tries {status.fallbacks.map((id) => LABELS[id]).join(", ")}.
        </p>
      ) : null}
      <ul className="mt-4 space-y-2 text-sm">
        {AI_PROVIDERS.map((id) => {
          const provider = status.providers[id];
          const detail = provider.configured
            ? "Ready"
            : provider.requiresApiKey
              ? provider.keySaved
                ? "Model is not set"
                : "API key is not set"
              : "Model is not set";
          return (
            <li key={id} className="flex items-center justify-between gap-3">
              <span>{LABELS[id]}</span>
              <span className="text-muted">{detail}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
