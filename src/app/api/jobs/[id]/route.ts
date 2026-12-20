import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { getJob, removeJob, saveJob } from "@/services/jobs/jobs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => getJob(await getOwnerId(), id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => saveJob(await getOwnerId(), body, id));
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => {
    await removeJob(await getOwnerId(), id);
    return { ok: true };
  });
}
