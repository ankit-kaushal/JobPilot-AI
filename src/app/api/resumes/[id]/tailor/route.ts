import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { tailorResume } from "@/services/resumes/resumes";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as { jobId?: string };
  return runApi(async () => tailorResume(await getOwnerId(), id, String(body.jobId ?? "")));
}
