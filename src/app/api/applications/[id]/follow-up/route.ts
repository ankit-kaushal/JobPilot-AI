import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { addFollowUp } from "@/services/applications/applications";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => addFollowUp(await getOwnerId(), id, body));
}
