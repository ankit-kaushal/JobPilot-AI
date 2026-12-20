import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { analyzeJob } from "@/services/matching/run-match";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => analyzeJob(await getOwnerId(), id));
}
