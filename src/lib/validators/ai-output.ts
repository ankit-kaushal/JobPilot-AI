import { z } from "zod";

export const jobAnalysisSchema = z.object({
  summary: z.string().trim().min(1).max(2_000),
  seniority: z.string().trim().min(1).max(120),
  workMode: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().max(80).optional(),
  experienceRequirement: z.string().trim().max(300).optional(),
  requiredSkills: z.array(z.string().trim().min(1)).max(40),
  preferredSkills: z.array(z.string().trim().min(1)).max(40),
  responsibilities: z.array(z.string().trim().min(1)).max(20),
});

export const resumeCustomizationSchema = z.object({
  summary: z.string().trim().min(1).max(2_000),
  highlightedExperience: z.array(z.object({
    company: z.string().trim().min(1),
    title: z.string().trim().min(1),
    bullets: z.array(z.string().trim().min(1)).max(8),
  })).max(12),
  skillsToEmphasize: z.array(z.string().trim().min(1)).max(30),
  notes: z.string().trim().max(1_000),
});

export const coverLetterSchema = z.object({
  subject: z.string().trim().min(1).max(180),
  body: z.string().trim().min(1).max(8_000),
});

export const screeningAnswersSchema = z.object({
  answers: z.array(z.object({
    question: z.string().trim().min(1),
    answer: z.string().trim().min(1).max(4_000),
    confidence: z.enum(["high", "medium", "low"]),
  })).max(30),
});

export const latexTailorSchema = z.object({
  updatedLatex: z.string().trim().min(20).max(60_000),
  addedSkills: z.array(z.string().trim().min(1)).max(40),
  removedSkills: z.array(z.string().trim().min(1)).max(40),
  modifiedPoints: z.array(z.object({
    section: z.string().trim().min(1).max(120),
    action: z.enum(["added", "updated", "removed"]),
    before: z.string().trim().max(1_000).optional(),
    after: z.string().trim().max(1_000).optional(),
    reason: z.string().trim().min(1).max(500),
  })).max(30),
  summary: z.string().trim().min(1).max(2_000),
});

export type JobAnalysis = z.infer<typeof jobAnalysisSchema>;
export type ResumeCustomization = z.infer<typeof resumeCustomizationSchema>;
export type CoverLetterDraft = z.infer<typeof coverLetterSchema>;
export type ScreeningAnswers = z.infer<typeof screeningAnswersSchema>;
export type LatexTailorResult = z.infer<typeof latexTailorSchema>;
