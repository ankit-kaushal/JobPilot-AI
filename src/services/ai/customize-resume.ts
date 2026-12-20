import { generateObject } from "@/lib/ai";
import {
  latexTailorSchema,
  resumeCustomizationSchema,
  type LatexTailorResult,
  type ResumeCustomization,
} from "@/lib/validators/ai-output";
import type { CandidateFacts } from "@/services/ai/candidate";

export async function customizeResume(input: {
  candidate: CandidateFacts;
  masterResumeText: string;
  jobDescription: string;
}): Promise<ResumeCustomization> {
  const result = await generateObject({
    schema: resumeCustomizationSchema,
    system: [
      "You tailor a resume for one job.",
      "Rephrase only experience that already appears in the profile or master resume.",
      "If a requirement is not supported by the source, mention it in notes instead of adding it to the resume.",
    ].join(" "),
    prompt: JSON.stringify({
      candidate: input.candidate,
      masterResumeText: input.masterResumeText,
      jobDescription: input.jobDescription,
    }),
  });

  return result.data;
}

function ensureCompleteLatexDocument(masterLatex: string, updatedLatex: string): string | null {
  const masterHasDoc = masterLatex.includes("\\begin{document}");
  if (!masterHasDoc) return updatedLatex;

  const docStart = updatedLatex.indexOf("\\begin{document}");
  if (docStart === -1 || !updatedLatex.includes("\\end{document}")) {
    return null;
  }

  // If AI dropped the preamble or custom macros, restore the exact preamble from masterLatex
  const masterDocStart = masterLatex.indexOf("\\begin{document}");
  const masterPreamble = masterLatex.slice(0, masterDocStart);
  const updatedPreamble = updatedLatex.slice(0, docStart);
  if (!updatedPreamble.includes("\\documentclass") || (masterPreamble.includes("\\newcommand") && !updatedPreamble.includes("\\newcommand"))) {
    return `${masterPreamble}${updatedLatex.slice(docStart)}`;
  }

  return updatedLatex;
}

export async function customizeLatexResume(input: {
  masterLatex: string;
  jobDescription: string;
  title?: string;
  company?: string;
  instructions?: string;
}): Promise<LatexTailorResult> {
  const system = [
    "You tailor a candidate's LaTeX resume to fit a specific job description.",
    "CRITICAL: updatedLatex MUST be the ENTIRE LaTeX file from \\documentclass through \\end{document}.",
    "Preserve the exact LaTeX preamble, packages, ALL \\newcommand / \\renewcommand definitions (such as \\resumeItem, \\resumeSubheading), employers, employment dates, and education.",
    "Never return only a partial snippet or single bullet.",
    "Based on the job description and any explicit user instructions, add relevant skills or bullet points, remove irrelevant skills or low-signal points, and refine wording.",
    "Properly escape special LaTeX characters (&, %, $, #, _) inside content text.",
    "Never leave empty length/counter commands like \\vspace{} or \\renewcommand{\\headrulewidth}{}, and never put [text] immediately after \\\\ without {} (use \\\\ {}[text] instead).",
    "List every skill added in addedSkills, every skill removed in removedSkills, and each bullet/section change in modifiedPoints.",
  ].join(" ");

  const buildPrompt = (extraNote?: string) =>
    JSON.stringify({
      title: input.title,
      company: input.company,
      instructions: [input.instructions, extraNote].filter(Boolean).join(" ") || undefined,
      jobDescription: input.jobDescription,
      masterLatex: input.masterLatex,
    });

  const first = await generateObject({
    schema: latexTailorSchema,
    system,
    prompt: buildPrompt(),
  });

  const repairedFirst = ensureCompleteLatexDocument(input.masterLatex, first.data.updatedLatex);
  if (repairedFirst) {
    return { ...first.data, updatedLatex: repairedFirst };
  }

  const retry = await generateObject({
    schema: latexTailorSchema,
    system,
    prompt: buildPrompt(
      "Your previous response omitted \\begin{document} or \\end{document}. Return the COMPLETE LaTeX document from \\documentclass to \\end{document}.",
    ),
    temperature: 0,
  });

  const repairedRetry = ensureCompleteLatexDocument(input.masterLatex, retry.data.updatedLatex);
  if (repairedRetry) {
    return { ...retry.data, updatedLatex: repairedRetry };
  }

  throw new Error(
    "AI returned a partial LaTeX snippet instead of the full resume document. Please try Tailor with AI again.",
  );
}
