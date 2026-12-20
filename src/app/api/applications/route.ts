import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { listApplications, openApplication } from "@/services/applications/applications";

export async function GET() {
  return runApi(async () => listApplications(await getOwnerId()));
}

export async function POST(request: Request) {
  const body = (await request.json()) as { jobId?: string; resumeId?: string };
  return runApi(async () => openApplication(await getOwnerId(), String(body.jobId ?? ""), body.resumeId));
}
