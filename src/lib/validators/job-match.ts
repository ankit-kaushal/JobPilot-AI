import { z } from "zod";
import { MATCH_RECOMMENDATIONS } from "@/config/domain";

const score = z.number().min(0).max(100);

export const jobMatchSchema = z.object({
  matchScore: score,
  skillMatch: score,
  experienceMatch: score,
  locationMatch: score,
  seniorityMatch: score,
  matchingSkills: z.array(z.string().trim().min(1)),
  missingSkills: z.array(z.string().trim().min(1)),
  recommendation: z.enum(MATCH_RECOMMENDATIONS),
  reason: z.string().trim().min(1).max(2_000),
  eligibility: z.string().trim().max(2_000).optional(),
  reasonsToApply: z.array(z.string().trim().min(1)).optional(),
  concerns: z.array(z.string().trim().min(1)).optional(),
});

export type JobMatch = z.infer<typeof jobMatchSchema>;
