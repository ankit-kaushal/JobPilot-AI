import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import {
  latexToPlainText,
  textToStarterLatex,
  validateLatexDocument,
} from "@/lib/resume/latex";
import { textToPdf } from "@/lib/resume/pdf";
import { connectDB } from "@/lib/mongodb/connection";
import { Job } from "@/models/job";
import { Resume, type IResumeTailorSummary } from "@/models/resume";
import {
  customizeLatexResume,
  customizeResume,
} from "@/services/ai/customize-resume";
import { profileFacts } from "@/services/profile/profile";

const execFileAsync = promisify(execFile);
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const MAX_BYTES = 8 * 1024 * 1024;

async function extractText(fileName: string, buffer: Buffer): Promise<string> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) {
    const { extractText: readPdf, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const result = await readPdf(pdf, { mergePages: true });
    return Array.isArray(result.text) ? result.text.join("\n") : String(result.text ?? "");
  }
  if (lower.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }
  if (lower.endsWith(".tex")) {
    const latex = buffer.toString("utf8");
    validateLatexDocument(latex);
    return latexToPlainText(latex);
  }
  throw new Error("Upload a PDF, DOCX, or .tex resume.");
}

export async function listResumes(userId: Types.ObjectId) {
  await connectDB();
  const resumes = await Resume.find({ user: userId }).sort({ isMaster: -1, updatedAt: -1 }).lean();
  return resumes.map((resume) => ({
    ...resume,
    id: String(resume._id),
    format: resume.format ?? "file",
  }));
}

export async function getResume(userId: Types.ObjectId, id: string) {
  await connectDB();
  const resume = await Resume.findOne({ _id: id, user: userId })
    .select("+extractedText +latexSource +jobDescription")
    .lean();
  if (!resume) throw new Error("Resume not found.");
  return {
    ...resume,
    id: String(resume._id),
    format: resume.format ?? (resume.latexSource ? "latex" : "file"),
  };
}

export async function uploadResume(userId: Types.ObjectId, file: File, master: boolean) {
  if (file.size <= 0 || file.size > MAX_BYTES) {
    throw new Error("Resume files must be between 1 byte and 8 MB.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const isTex = file.name.toLowerCase().endsWith(".tex");
  let text = "";
  try {
    text = (await extractText(file.name, buffer)).trim();
  } catch (error) {
    if (error instanceof Error && (error.message === "Upload a PDF, DOCX, or .tex resume." || error.message.includes("LaTeX"))) {
      throw error;
    }
    throw new Error("The file could not be read. Upload a text-based PDF, DOCX, or .tex file.");
  }
  if (!text) throw new Error("No text was found in that file.");

  await mkdir(UPLOAD_DIR, { recursive: true });
  const storageKey = `${randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  await writeFile(path.join(UPLOAD_DIR, storageKey), buffer);
  await connectDB();
  const hasMaster = await Resume.exists({ user: userId, isMaster: true });
  const makeMaster = master || !hasMaster;
  const latexSource = isTex ? buffer.toString("utf8") : undefined;

  const resume = await Resume.create({
    user: userId,
    label: file.name.replace(/\.[^.]+$/, "") || "Resume",
    kind: makeMaster ? "master" : "variant",
    format: isTex ? "latex" : "file",
    isMaster: makeMaster,
    version: 1,
    file: {
      fileName: file.name,
      mimeType: file.type || (isTex ? "application/x-tex" : "application/octet-stream"),
      size: file.size,
      storageKey,
    },
    latexSource,
    extractedText: text,
    excerpt: text.slice(0, 280),
    status: "processed",
  });
  if (resume.isMaster) {
    await Resume.updateMany({ user: userId, _id: { $ne: resume._id } }, { $set: { isMaster: false } });
  }
  revalidatePath("/resumes");
  return { ...resume.toObject(), id: String(resume._id) };
}

export async function saveLatexResume(
  userId: Types.ObjectId,
  input: {
    id?: string;
    label?: unknown;
    latexSource?: unknown;
    isMaster?: unknown;
    parentId?: unknown;
    jobId?: unknown;
    jobDescription?: unknown;
    tailorSummary?: unknown;
  },
) {
  await connectDB();
  const latexSource = String(input.latexSource ?? "");
  validateLatexDocument(latexSource);
  const plainText = latexToPlainText(latexSource);
  const label = String(input.label ?? "").trim() || "Master LaTeX Resume";
  const jobDescription = typeof input.jobDescription === "string"
    ? input.jobDescription.trim().slice(0, 25_000) || undefined
    : undefined;

  const rawSummary = input.tailorSummary && typeof input.tailorSummary === "object"
    ? (input.tailorSummary as Partial<IResumeTailorSummary>)
    : undefined;
  const tailorSummary: IResumeTailorSummary | undefined = rawSummary
    ? {
        summary: typeof rawSummary.summary === "string" ? rawSummary.summary.slice(0, 2_000) : undefined,
        addedSkills: Array.isArray(rawSummary.addedSkills)
          ? rawSummary.addedSkills.map((s) => String(s).trim()).filter(Boolean)
          : [],
        removedSkills: Array.isArray(rawSummary.removedSkills)
          ? rawSummary.removedSkills.map((s) => String(s).trim()).filter(Boolean)
          : [],
        changes: Array.isArray(rawSummary.changes)
          ? rawSummary.changes
              .map((c) => ({
                section: String(c.section ?? "General").trim() || "General",
                action: (c.action === "added" || c.action === "removed" ? c.action : "updated") as
                  | "added"
                  | "updated"
                  | "removed",
                before: c.before ? String(c.before).slice(0, 1_000) : undefined,
                after: c.after ? String(c.after).slice(0, 1_000) : undefined,
                reason: String(c.reason ?? "Tailored for JD").trim().slice(0, 500) || "Tailored for JD",
              }))
              .slice(0, 30)
          : [],
      }
    : undefined;

  if (input.id) {
    const current = await Resume.findOne({ _id: input.id, user: userId });
    if (!current) throw new Error("Resume not found.");
    current.label = label;
    current.format = "latex";
    current.latexSource = latexSource;
    current.extractedText = plainText;
    current.excerpt = plainText.slice(0, 280);
    current.status = "processed";
    if (jobDescription !== undefined) current.jobDescription = jobDescription;
    if (tailorSummary) {
      current.tailorSummary = tailorSummary;
      current.highlights = tailorSummary.addedSkills;
    }
    if (typeof input.isMaster === "boolean") {
      current.isMaster = input.isMaster;
      current.kind = input.isMaster ? "master" : current.kind;
    }
    await current.save();
    if (current.isMaster) {
      await Resume.updateMany({ user: userId, _id: { $ne: current._id } }, { $set: { isMaster: false } });
    }
    revalidatePath("/resumes");
    return { ...current.toObject(), id: String(current._id) };
  }

  const parentId = typeof input.parentId === "string" && Types.ObjectId.isValid(input.parentId)
    ? new Types.ObjectId(input.parentId)
    : undefined;
  const parent = parentId ? await Resume.findOne({ _id: parentId, user: userId }).select("version") : null;
  const jobId = typeof input.jobId === "string" && Types.ObjectId.isValid(input.jobId)
    ? new Types.ObjectId(input.jobId)
    : undefined;

  const hasMaster = await Resume.exists({ user: userId, isMaster: true });
  const makeMaster = typeof input.isMaster === "boolean"
    ? input.isMaster
    : !parent && !hasMaster;

  const resume = await Resume.create({
    user: userId,
    label,
    kind: parent || !makeMaster ? "variant" : "master",
    format: "latex",
    isMaster: makeMaster,
    parent: parent?._id,
    version: parent ? parent.version + 1 : 1,
    job: jobId,
    latexSource,
    jobDescription,
    tailorSummary,
    extractedText: plainText,
    excerpt: plainText.slice(0, 280),
    highlights: tailorSummary?.addedSkills ?? [],
    status: "processed",
  });

  if (resume.isMaster) {
    await Resume.updateMany({ user: userId, _id: { $ne: resume._id } }, { $set: { isMaster: false } });
  }
  revalidatePath("/resumes");
  return { ...resume.toObject(), id: String(resume._id) };
}

export async function deleteResume(userId: Types.ObjectId, id: string) {
  await connectDB();
  const resume = await Resume.findOneAndDelete({ _id: id, user: userId }).lean();
  if (!resume) throw new Error("Resume not found.");
  if (resume.file?.storageKey) {
    const safeKey = path.basename(resume.file.storageKey);
    await rm(path.join(UPLOAD_DIR, safeKey), { force: true }).catch(() => {});
  }
  revalidatePath("/resumes");
  return { deleted: true };
}

function tailoredText(customization: {
  summary: string;
  highlightedExperience: Array<{ company: string; title: string; bullets: string[] }>;
  skillsToEmphasize: string[];
  notes: string;
}): string {
  const experience = customization.highlightedExperience
    .map((item) => `${item.company} — ${item.title}\n${item.bullets.map((bullet) => `- ${bullet}`).join("\n")}`)
    .join("\n\n");
  return [
    customization.summary,
    experience ? `Experience\n${experience}` : "",
    customization.skillsToEmphasize.length ? `Skills\n${customization.skillsToEmphasize.join(", ")}` : "",
    customization.notes ? `Notes for review\n${customization.notes}` : "",
  ].filter(Boolean).join("\n\n");
}

export async function tailorResume(userId: Types.ObjectId, resumeId: string, jobId: string) {
  await connectDB();
  const [resume, job, candidate] = await Promise.all([
    Resume.findOne({ _id: resumeId, user: userId }).select("+extractedText"),
    Job.findOne({ _id: jobId, user: userId }).select("+description"),
    profileFacts(userId),
  ]);
  if (!resume?.extractedText) throw new Error("Choose a resume that has extracted text.");
  if (!job?.description.trim()) throw new Error("Add a job description before tailoring.");
  const customization = await customizeResume({
    candidate,
    masterResumeText: resume.extractedText,
    jobDescription: job.description,
  });
  const text = tailoredText(customization);
  const variant = await Resume.create({
    user: userId,
    label: `${resume.label} · ${job.company}`,
    kind: "variant",
    format: "file",
    isMaster: false,
    parent: resume._id,
    version: resume.version + 1,
    job: job._id,
    extractedText: text,
    excerpt: text.slice(0, 280),
    highlights: customization.skillsToEmphasize,
    status: "processed",
  });
  revalidatePath("/resumes");
  return variant;
}

export async function tailorLatexFromJd(
  userId: Types.ObjectId,
  resumeId: string,
  input: {
    jobDescription?: unknown;
    instructions?: unknown;
    title?: unknown;
    company?: unknown;
    latexOverride?: unknown;
  },
) {
  await connectDB();
  const resume = await Resume.findOne({ _id: resumeId, user: userId }).select("+latexSource +extractedText");
  if (!resume) throw new Error("Resume not found.");
  let masterLatex = typeof input.latexOverride === "string" && input.latexOverride.trim()
    ? input.latexOverride
    : resume.latexSource;
  if (!masterLatex?.trim() && resume.extractedText?.trim()) {
    masterLatex = textToStarterLatex(resume.label, resume.extractedText);
  }
  if (!masterLatex?.trim()) {
    throw new Error("Save a LaTeX or text-based resume first before tailoring.");
  }

  const jobDescription = String(input.jobDescription ?? "").trim();
  if (!jobDescription) {
    throw new Error("Paste a job description first.");
  }

  const result = await customizeLatexResume({
    masterLatex,
    jobDescription,
    title: typeof input.title === "string" ? input.title.trim() || undefined : undefined,
    company: typeof input.company === "string" ? input.company.trim() || undefined : undefined,
    instructions: typeof input.instructions === "string" ? input.instructions.trim() || undefined : undefined,
  });

  validateLatexDocument(result.updatedLatex);

  return {
    masterLatex,
    updatedLatex: result.updatedLatex,
    addedSkills: result.addedSkills,
    removedSkills: result.removedSkills,
    modifiedPoints: result.modifiedPoints,
    summary: result.summary,
  };
}

export type PdfEngine = "remote-pdflatex" | "local-latex" | "fallback";

async function compileWithRemoteService(
  latexSource: string,
): Promise<{ bytes: Uint8Array; engine: PdfEngine } | null> {
  const rawUrl = process.env.LATEX_COMPILER_URL?.trim();
  if (!rawUrl) return null;

  const base = rawUrl.replace(/\/$/, "");
  const endpoint = base.endsWith("/compile") || base.endsWith("/builds/sync")
    ? base
    : `${base}/compile`;
  const secret = process.env.LATEX_COMPILER_SECRET?.trim();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret) headers.authorization = `Bearer ${secret}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ latexSource }),
      signal: AbortSignal.timeout(75_000),
    });
  } catch {
    return null;
  }

  if (response.ok && (response.headers.get("content-type") || "").includes("application/pdf")) {
    return {
      bytes: new Uint8Array(await response.arrayBuffer()),
      engine: "remote-pdflatex",
    };
  }

  if (response.status === 422) {
    const err = (await response.json().catch(() => ({}))) as { message?: string; log?: string };
    throw new Error(err.message || err.log || "LaTeX compilation error.");
  }

  return null;
}

async function tryCompileLocalLatexPdf(
  latexSource: string,
): Promise<{ bytes: Uint8Array; engine: PdfEngine } | null> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "jobpilot-tex-"));
  const texPath = path.join(dir, "resume.tex");
  const pdfPath = path.join(dir, "resume.pdf");
  const tectonicBins = ["/opt/homebrew/bin/tectonic", "/usr/local/bin/tectonic", "tectonic"];
  const pdflatexBins = [
    "/Library/TeX/texbin/pdflatex",
    "/opt/homebrew/bin/pdflatex",
    "/usr/local/bin/pdflatex",
    "pdflatex",
  ];

  try {
    await writeFile(texPath, latexSource, "utf8");
    for (const bin of tectonicBins) {
      try {
        await execFileAsync(bin, ["--outdir", dir, texPath], { timeout: 25_000 });
        return { bytes: new Uint8Array(await readFile(pdfPath)), engine: "local-latex" };
      } catch {
        // Try next candidate
      }
    }
    for (const bin of pdflatexBins) {
      try {
        await execFileAsync(
          bin,
          ["-interaction=nonstopmode", "-halt-on-error", "-no-shell-escape", "-output-directory", dir, texPath],
          { timeout: 25_000 },
        );
        return { bytes: new Uint8Array(await readFile(pdfPath)), engine: "local-latex" };
      } catch {
        // Try next candidate
      }
    }
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function compileOrFallbackLatexPdf(
  label: string,
  latexSource: string,
): Promise<{ bytes: Uint8Array; engine: PdfEngine }> {
  const remote = await compileWithRemoteService(latexSource);
  if (remote) return remote;

  const local = await tryCompileLocalLatexPdf(latexSource);
  if (local) return local;

  const plain = latexToPlainText(latexSource);
  if (!plain) throw new Error("LaTeX source produced no readable text.");
  return {
    bytes: await textToPdf(label.trim() || "Resume", plain),
    engine: "fallback",
  };
}

export async function previewLatexPdf(input: { label?: string; latexSource: string }) {
  validateLatexDocument(input.latexSource);
  return compileOrFallbackLatexPdf(input.label?.trim() || "Resume", input.latexSource);
}

export async function exportResumeTex(userId: Types.ObjectId, id: string) {
  const resume = await getResume(userId, id);
  if (!resume.latexSource) throw new Error("This resume does not have LaTeX source.");
  return {
    fileName: `${resume.label.replace(/[^\w.-]+/g, "_")}.tex`,
    content: resume.latexSource,
  };
}

export async function exportResumePdf(userId: Types.ObjectId, id: string) {
  const resume = await getResume(userId, id);
  const fileName = `${resume.label.replace(/[^\w.-]+/g, "_")}.pdf`;
  if (resume.latexSource) {
    const result = await compileOrFallbackLatexPdf(resume.label, resume.latexSource);
    return { fileName, bytes: result.bytes, engine: result.engine };
  }
  const plain = resume.extractedText || "";
  if (!plain) throw new Error("This resume has no text to export.");
  const bytes = await textToPdf(resume.label, plain);
  return { fileName, bytes, engine: "fallback" as PdfEngine };
}

export async function getResumeFile(userId: Types.ObjectId, id: string) {
  const resume = await getResume(userId, id);
  if (resume.file?.storageKey) {
    const safeKey = path.basename(resume.file.storageKey);
    const fullPath = path.join(UPLOAD_DIR, safeKey);
    try {
      const bytes = await readFile(fullPath);
      return {
        fileName: resume.file.fileName || safeKey,
        mimeType: resume.file.mimeType || "application/pdf",
        bytes: new Uint8Array(bytes),
      };
    } catch {
      // Fall back to PDF export if the original file is missing on disk.
    }
  }
  const exported = await exportResumePdf(userId, id);
  return {
    fileName: exported.fileName,
    mimeType: "application/pdf",
    bytes: exported.bytes,
  };
}
