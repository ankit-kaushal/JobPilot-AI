import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { deleteResume, getResume, saveLatexResume } from "@/services/resumes/resumes";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => getResume(await getOwnerId(), id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return runApi(async () => saveLatexResume(await getOwnerId(), { ...body, id }));
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return runApi(async () => deleteResume(await getOwnerId(), id));
}
