import { io } from "next/cache";
import { getPublicAIStatus } from "@/lib/ai/config";
import { AIError } from "@/lib/ai/errors";

export async function GET() {
  await io();

  try {
    return Response.json(getPublicAIStatus());
  } catch (error) {
    const message = error instanceof AIError ? error.message : "AI configuration is invalid.";
    return Response.json({ ok: false, message }, { status: 400 });
  }
}
