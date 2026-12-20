import { generateObject } from "@/lib/ai";
import { jobMatchSchema, type JobMatch } from "@/lib/validators/job-match";
import type { CandidateFacts, JobFacts } from "@/services/ai/candidate";

export async function matchJobToProfile(input: {
  candidate: CandidateFacts;
  job: JobFacts;
  threshold: number;
}): Promise<{ data: JobMatch; provider: string; model: string }> {
  const result = await generateObject({
    schema: jobMatchSchema,
    system: [
      "You compare a candidate profile with one job.",
      "Score each dimension from 0 to 100.",
      "Do not treat one missing optional skill as a rejection.",
      `The candidate's apply threshold is ${input.threshold}.`,
      "recommendation must be one of: Strong Match, Good Match, Partial Match, Weak Match.",
    ].join(" "),
    prompt: JSON.stringify({ candidate: input.candidate, job: input.job }),
  });

  return { data: result.data, provider: result.provider, model: result.model };
}
