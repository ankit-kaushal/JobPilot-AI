import { generateObject } from "@/lib/ai";
import { jobAnalysisSchema, type JobAnalysis } from "@/lib/validators/ai-output";

export async function analyzeJobDescription(input: {
  title?: string;
  company?: string;
  description: string;
}): Promise<JobAnalysis> {
  const result = await generateObject({
    schema: jobAnalysisSchema,
    system: "You analyze job descriptions for a job search assistant. Extract only what the description states.",
    prompt: [
      input.title ? `Title: ${input.title}` : "",
      input.company ? `Company: ${input.company}` : "",
      "Job description:",
      input.description,
    ].filter(Boolean).join("\n"),
  });

  return result.data;
}
