import { jsonError, runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { listResumes, saveLatexResume, uploadResume } from "@/services/resumes/resumes";

export async function GET() {
  return runApi(async () => listResumes(await getOwnerId()));
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return runApi(async () => saveLatexResume(await getOwnerId(), body));
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError(new Error("Choose a resume file."));
    const master = form.get("master") === "true";
    return runApi(async () => uploadResume(await getOwnerId(), file, master));
  } catch (error) {
    return jsonError(error);
  }
}
