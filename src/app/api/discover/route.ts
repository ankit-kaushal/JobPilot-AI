import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { discoverJobs } from "@/services/jobs/discover";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { force?: boolean };
  return runApi(async () => discoverJobs(await getOwnerId(), { force: body.force === true }));
}
