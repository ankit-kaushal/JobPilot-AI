import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { tailorLatexFromJd } from "@/services/resumes/resumes";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return runApi(async () => tailorLatexFromJd(await getOwnerId(), id, body));
}
