import { MATCH_RECOMMENDATIONS } from "@/config/domain";
import type { DiscoveredJob } from "@/lib/jobs/public-feeds";

export interface RulesMatch {
  matchScore: number;
  skillMatch: number;
  experienceMatch: number;
  locationMatch: number;
  seniorityMatch: number;
  matchingSkills: string[];
  missingSkills: string[];
  recommendation: (typeof MATCH_RECOMMENDATIONS)[number];
  reason: string;
  reasonsToApply: string[];
  concerns: string[];
  provider: "rules";
  model: "profile-overlap";
}

const CORE = /javascript|typescript|\breact\b|next\.?js|html|\bcss\b|tailwind|redux|graphql/i;

function hasTerm(haystack: string, term: string): boolean {
  const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, "i").test(haystack);
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function recommendation(score: number): RulesMatch["recommendation"] {
  if (score >= 85) return "Strong Match";
  if (score >= 70) return "Good Match";
  if (score >= 50) return "Partial Match";
  return "Weak Match";
}

export function scoreAgainstProfile(input: {
  skills: string[];
  yearsOfExperience?: number;
  titles: string[];
  job: Pick<DiscoveredJob, "title" | "description" | "location" | "tags" | "workMode">;
}): RulesMatch {
  const haystack = `${input.job.title} ${input.job.tags.join(" ")} ${input.job.description}`.toLowerCase();
  const titleHaystack = `${input.job.title} ${input.job.tags.join(" ")}`.toLowerCase();
  const core = input.skills.filter((skill) => CORE.test(skill));
  const matched = core.filter((skill) => hasTerm(haystack, skill));
  const missing = core.filter((skill) => !matched.includes(skill));
  const skillMatch = core.length === 0 ? 60 : clamp((matched.length / core.length) * 100);
  const titleHit = ["frontend", "front-end", "front end", "react", "next.js", "nextjs", ...input.titles]
    .some((term) => term.trim().length > 2 && hasTerm(titleHaystack, term.trim().toLowerCase()));
  const titleScore = titleHit ? 100 : 65;

  const yearsAsked = input.job.description.match(/(\d{1,2})\+?\s*(?:years|yrs)/i);
  const requiredYears = yearsAsked ? Number(yearsAsked[1]) : undefined;
  const years = input.yearsOfExperience;
  let experienceMatch = 70;
  const concerns: string[] = [];
  if (requiredYears && years != null) {
    experienceMatch = requiredYears <= years + 1 ? 90 : 40;
    if (requiredYears > years + 1) {
      concerns.push(`The posting asks for ${requiredYears} years. Your profile lists ${years}.`);
    }
  }

  const place = `${input.job.location ?? ""} ${input.job.workMode}`.toLowerCase();
  const locationMatch = /remote|worldwide|anywhere|global/.test(place) || input.job.workMode === "remote" ? 100 : 55;
  const seniorityMatch = /\bintern\b|\bjunior\b/i.test(input.job.title) ? 45 : titleHit ? 80 : 60;
  let matchScore = clamp(titleScore * 0.35 + skillMatch * 0.35 + experienceMatch * 0.15 + locationMatch * 0.15);
  if (/\bstaff\b|\bprincipal\b|\barchitect\b|\blead\b|\bmanager\b/i.test(input.job.title)) {
    matchScore = Math.min(matchScore, 64);
    concerns.push("The title is a lead, staff, or architect role, above the profile's frontend engineer level.");
  }

  return {
    matchScore,
    skillMatch,
    experienceMatch,
    locationMatch,
    seniorityMatch,
    matchingSkills: matched,
    missingSkills: missing,
    recommendation: recommendation(matchScore),
    reason: matched.length
      ? `${matched.join(", ")} from your profile appear in this role. Score ${matchScore} from the title, skills, experience, and location.`
      : `The title fits a frontend search, and none of the core profile skills were found in the text. Score ${matchScore}.`,
    reasonsToApply: matched.map((skill) => `${skill} is listed in your profile and this role.`),
    concerns,
    provider: "rules",
    model: "profile-overlap",
  };
}
