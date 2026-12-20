export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export const EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "freelance",
] as const;
export const SALARY_PERIODS = ["year", "month", "hour"] as const;

export const JOB_STATUSES = ["active", "expired", "closed"] as const;
export const JOB_SOURCE_TYPES = [
  "career_page",
  "public_api",
  "rss",
  "aggregator",
  "manual",
  "url",
] as const;

export const APPLICATION_STATUSES = [
  "discovered",
  "saved",
  "shortlisted",
  "ready_to_apply",
  "applied",
  "assessment",
  "interview",
  "rejected",
  "offer",
  "withdrawn",
] as const;

export const SUBMITTED_APPLICATION_STATUSES = [
  "applied",
  "assessment",
  "interview",
  "rejected",
  "offer",
  "withdrawn",
] as const;

export const FOLLOW_UP_STATUSES = ["pending", "done", "snoozed"] as const;
export const RESUME_KINDS = ["master", "variant"] as const;
export const RESUME_STATUSES = ["uploaded", "processed", "failed"] as const;
export const MATCH_RECOMMENDATIONS = [
  "Strong Match",
  "Good Match",
  "Partial Match",
  "Weak Match",
] as const;

export const THEME_MODES = ["light", "dark", "system"] as const;
export const AI_PROVIDERS = ["gemini", "groq", "ollama", "openai"] as const;

export const DEFAULT_MATCH_THRESHOLD = 70;
export const APP_TIME_ZONE = "Asia/Kolkata";

export type WorkMode = (typeof WORK_MODES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type JobStatus = (typeof JOB_STATUSES)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type ThemeMode = (typeof THEME_MODES)[number];
