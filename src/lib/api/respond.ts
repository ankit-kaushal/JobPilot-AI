import { io } from "next/cache";
import { AIError, redactSecrets } from "@/lib/ai/errors";

export async function beginApi(): Promise<void> {
  await io();
}

export function jsonOk<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}

export async function runApi(work: () => Promise<unknown>): Promise<Response> {
  try {
    await beginApi();
    return jsonOk(await work());
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return jsonError(error, /not found/i.test(message) ? 404 : 400);
  }
}

export function jsonError(error: unknown, status = 400): Response {
  const message = error instanceof Error ? redactSecrets(error.message) : "Something went wrong.";
  const code = error instanceof AIError ? error.code : undefined;
  const httpStatus = error instanceof AIError && error.code === "config" ? 400 : status;
  return Response.json({ message, code }, { status: httpStatus });
}
