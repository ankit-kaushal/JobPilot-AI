import { beginApi, jsonError } from "@/lib/api/respond";
import { previewLatexPdf } from "@/services/resumes/resumes";

export async function POST(request: Request) {
  try {
    await beginApi();
    const body = (await request.json().catch(() => ({}))) as {
      label?: unknown;
      latexSource?: unknown;
    };
    const label = String(body.label ?? "Resume").trim() || "Resume";
    const latexSource = String(body.latexSource ?? "");
    const { bytes, engine } = await previewLatexPdf({ label, latexSource });
    const fileName = `${label.replace(/[^\w.-]+/g, "_") || "resume"}.pdf`;
    return new Response(Buffer.from(bytes), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${fileName}"`,
        "x-pdf-engine": engine,
      },
    });
  } catch (error) {
    return jsonError(error, 400);
  }
}
