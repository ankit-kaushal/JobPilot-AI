import { beginApi, jsonError } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { exportResumeTex } from "@/services/resumes/resumes";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await beginApi();
    const { id } = await context.params;
    const file = await exportResumeTex(await getOwnerId(), id);
    return new Response(file.content, {
      headers: {
        "content-type": "application/x-tex; charset=utf-8",
        "content-disposition": `attachment; filename="${file.fileName}"`,
      },
    });
  } catch (error) {
    return jsonError(error, error instanceof Error && /not found/i.test(error.message) ? 404 : 400);
  }
}
