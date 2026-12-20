import { generateObject } from "@/lib/ai";
import { screeningAnswersSchema, type ScreeningAnswers } from "@/lib/validators/ai-output";
import type { CandidateFacts, JobFacts } from "@/services/ai/candidate";

export async function answerScreeningQuestions(input: {
  candidate: CandidateFacts;
  job: JobFacts;
  questions: string[];
}): Promise<ScreeningAnswers> {
  const result = await generateObject({
    schema: screeningAnswersSchema,
    system: [
      "You draft screening answers for the candidate to review before submission.",
      "If the profile does not contain the fact needed for a question, say what is unknown and set confidence to low.",
      "Do not claim years, tools, or employers that are absent from the profile.",
    ].join(" "),
    prompt: JSON.stringify(input),
  });

  return result.data;
}
