import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { getApplication, updateApplication } from "@/services/applications/applications";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => getApplication(await getOwnerId(), id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => updateApplication(await getOwnerId(), id, body));
}
