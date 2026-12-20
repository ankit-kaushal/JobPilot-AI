import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { draftCoverLetter } from "@/services/applications/applications";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => draftCoverLetter(await getOwnerId(), id));
}
