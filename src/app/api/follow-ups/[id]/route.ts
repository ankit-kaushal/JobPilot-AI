import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { completeFollowUp } from "@/services/applications/applications";

export async function PATCH(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => completeFollowUp(await getOwnerId(), id));
}
