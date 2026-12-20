import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { addSource, listSources } from "@/services/jobs/jobs";

export async function GET() {
  return runApi(async () => listSources(await getOwnerId()));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => addSource(await getOwnerId(), body));
}
