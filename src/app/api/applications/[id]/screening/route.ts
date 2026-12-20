import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { draftScreening } from "@/services/applications/applications";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as { questions?: string[] };
  return runApi(async () => draftScreening(await getOwnerId(), id, body.questions ?? []));
}
