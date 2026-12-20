export interface DiscoveredJob {
  externalId: string;
  title: string;
  company: string;
  description: string;
  applicationUrl?: string;
  location?: string;
  tags: string[];
  workMode: "remote" | "hybrid" | "onsite" | "unspecified";
  employmentType: "full_time" | "part_time" | "contract" | "internship" | "freelance" | "unspecified";
  postedAt?: Date;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
}

export interface PublicFeed {
  name: string;
  endpoint: string;
}

export const PUBLIC_FEEDS: PublicFeed[] = [
  {
    name: "Remotive",
    endpoint: "https://remotive.com/api/remote-jobs?category=software-dev&search=frontend",
  },
  {
    name: "Jobicy",
    endpoint: "https://jobicy.com/api/v2/remote-jobs?count=50&tag=frontend",
  },
  {
    name: "Remote OK",
    endpoint: "https://remoteok.com/api?tag=frontend",
  },
];

const ROLE_TERMS = [
  "frontend",
  "front-end",
  "front end",
  "react",
  "next.js",
  "nextjs",
  "javascript",
  "typescript",
  "ui engineer",
  "web developer",
];

const SKIP_TITLE = /\bintern\b|\bdirector\b|\bhead of\b|\bvice president\b|\bvp\b|\bchief\b|\brecruiter\b|\bsales\b|\bcustomer service\b/i;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function list(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter(Boolean);
}

export function plainText(value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 2; pass += 1) {
    decoded = decoded
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));
  }
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasTerm(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, "i").test(haystack);
}

export function isTargetRole(input: { title: string; tags?: string[]; titles?: string[] }): boolean {
  if (SKIP_TITLE.test(input.title)) return false;
  const title = input.title.toLowerCase();
  if (ROLE_TERMS.some((term) => hasTerm(title, term))) return true;
  return (input.titles ?? []).some((label) => label.trim().length > 3 && hasTerm(title, label.trim().toLowerCase()));
}

function httpUrl(value: string): string | undefined {
  if (!value.startsWith("http://") && !value.startsWith("https://")) return undefined;
  return value;
}

function employment(value: string): DiscoveredJob["employmentType"] {
  const textValue = value.toLowerCase();
  if (textValue.includes("part")) return "part_time";
  if (textValue.includes("contract") || textValue.includes("freelance")) return "contract";
  if (textValue.includes("intern")) return "internship";
  if (textValue.includes("full")) return "full_time";
  return "unspecified";
}

function posted(value: unknown): Date | undefined {
  if (typeof value === "number" && value > 1_000_000_000) {
    const millis = value > 10_000_000_000 ? value : value * 1000;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  if (typeof value === "string" && value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return undefined;
}

function job(input: DiscoveredJob): DiscoveredJob | null {
  if (!input.title || !input.company) return null;
  return { ...input, description: input.description.slice(0, 12_000) };
}

export function normalizeFeed(name: string, payload: unknown): DiscoveredJob[] {
  if (name === "Remotive") return normalizeRemotive(payload);
  if (name === "Jobicy") return normalizeJobicy(payload);
  if (name === "Remote OK") return normalizeRemoteOk(payload);
  return [];
}

function normalizeRemotive(payload: unknown): DiscoveredJob[] {
  const records = payload && typeof payload === "object" && Array.isArray((payload as { jobs?: unknown }).jobs)
    ? (payload as { jobs: unknown[] }).jobs
    : [];
  return records.flatMap((record) => {
    if (!record || typeof record !== "object") return [];
    const item = record as Record<string, unknown>;
    const normalized = job({
      externalId: String(item.id ?? ""),
      title: text(item.title),
      company: text(item.company_name),
      description: plainText(text(item.description)),
      applicationUrl: httpUrl(text(item.url)),
      location: text(item.candidate_required_location) || undefined,
      tags: list(item.tags),
      workMode: "remote",
      employmentType: employment(text(item.job_type)),
      postedAt: posted(item.publication_date),
    });
    return normalized ? [normalized] : [];
  });
}

function normalizeJobicy(payload: unknown): DiscoveredJob[] {
  const records = payload && typeof payload === "object" && Array.isArray((payload as { jobs?: unknown }).jobs)
    ? (payload as { jobs: unknown[] }).jobs
    : [];
  return records.flatMap((record) => {
    if (!record || typeof record !== "object") return [];
    const item = record as Record<string, unknown>;
    const currency = text(item.salaryCurrency).toUpperCase();
    const normalized = job({
      externalId: String(item.id ?? ""),
      title: text(item.jobTitle),
      company: text(item.companyName),
      description: plainText(text(item.jobDescription)),
      applicationUrl: httpUrl(text(item.url)),
      location: text(item.jobGeo) || undefined,
      tags: list(item.jobIndustry),
      workMode: "remote",
      employmentType: employment(list(item.jobType).join(" ")),
      postedAt: posted(item.pubDate),
      salaryMin: typeof item.salaryMin === "number" ? item.salaryMin : undefined,
      salaryMax: typeof item.salaryMax === "number" ? item.salaryMax : undefined,
      currency: /^[A-Z]{3}$/.test(currency) ? currency : undefined,
    });
    return normalized ? [normalized] : [];
  });
}

function normalizeRemoteOk(payload: unknown): DiscoveredJob[] {
  const records = Array.isArray(payload) ? payload : [];
  return records.flatMap((record) => {
    if (!record || typeof record !== "object") return [];
    const item = record as Record<string, unknown>;
    const title = text(item.position);
    if (!title) return [];
    const normalized = job({
      externalId: String(item.id ?? ""),
      title,
      company: text(item.company),
      description: plainText(text(item.description)),
      applicationUrl: httpUrl(text(item.apply_url) || text(item.url)),
      location: text(item.location) || undefined,
      tags: list(item.tags),
      workMode: "remote",
      employmentType: "full_time",
      postedAt: posted(item.date),
      salaryMin: typeof item.salary_min === "number" && item.salary_min > 0 ? item.salary_min : undefined,
      salaryMax: typeof item.salary_max === "number" && item.salary_max > 0 ? item.salary_max : undefined,
      currency: "USD",
    });
    return normalized ? [normalized] : [];
  });
}
