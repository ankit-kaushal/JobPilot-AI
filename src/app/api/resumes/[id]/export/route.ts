import { beginApi, jsonError } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { exportResumePdf } from "@/services/resumes/resumes";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await beginApi();
    const { id } = await context.params;
    const file = await exportResumePdf(await getOwnerId(), id);
    return new Response(Buffer.from(file.bytes), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${file.fileName}"`,
        "x-pdf-engine": file.engine,
      },
    });
  } catch (error) {
    return jsonError(error, error instanceof Error && /not found/i.test(error.message) ? 404 : 400);
  }
}
