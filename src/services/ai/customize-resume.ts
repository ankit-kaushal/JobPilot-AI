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

export async function customizeLatexResume(input: {
  masterLatex: string;
  jobDescription: string;
  title?: string;
  company?: string;
  instructions?: string;
}): Promise<LatexTailorResult> {
  const result = await generateObject({
    schema: latexTailorSchema,
    system: [
      "You tailor a candidate's LaTeX resume to fit a specific job description.",
      "Return a complete, valid, compilable LaTeX document in updatedLatex.",
      "Preserve the original LaTeX documentclass, packages, custom macros, employers, employment dates, and education.",
      "Based on the job description and any explicit user instructions, add relevant skills or bullet points, remove irrelevant skills or low-signal points, and refine wording.",
      "Properly escape special LaTeX characters (&, %, $, #, _) inside content text.",
      "Never leave empty length/counter commands like \\vspace{} or \\renewcommand{\\headrulewidth}{}, and never put [text] immediately after \\\\ without {} (use \\\\ {}[text] instead).",
      "List every skill added in addedSkills, every skill removed in removedSkills, and each bullet/section change in modifiedPoints.",
    ].join(" "),
    prompt: JSON.stringify({
      title: input.title,
      company: input.company,
      instructions: input.instructions,
      jobDescription: input.jobDescription,
      masterLatex: input.masterLatex,
    }),
  });

  return result.data;
}
