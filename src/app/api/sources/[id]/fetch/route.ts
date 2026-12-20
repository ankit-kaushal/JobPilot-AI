import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { fetchSource } from "@/services/jobs/jobs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => fetchSource(await getOwnerId(), id));
}
