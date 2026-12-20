import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { listJobs, saveJob } from "@/services/jobs/jobs";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  return runApi(async () => listJobs(await getOwnerId(), query));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => saveJob(await getOwnerId(), body));
}
