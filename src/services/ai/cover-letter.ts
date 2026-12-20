import { generateObject } from "@/lib/ai";
import { coverLetterSchema, type CoverLetterDraft } from "@/lib/validators/ai-output";
import type { CandidateFacts, JobFacts } from "@/services/ai/candidate";

export async function generateCoverLetter(input: {
  candidate: CandidateFacts;
  job: JobFacts;
}): Promise<CoverLetterDraft> {
  const result = await generateObject({
    schema: coverLetterSchema,
    system: [
      "You write a cover letter in natural professional English.",
      "Avoid stock phrases such as 'I am writing to express my interest' and 'delve'.",
      "Refer only to companies, titles, and skills present in the candidate profile.",
    ].join(" "),
    prompt: JSON.stringify(input),
  });

  return result.data;
}
