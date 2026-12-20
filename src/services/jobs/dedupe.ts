import { createHash } from "node:crypto";

export interface JobIdentity {
  source?: string | null;
  externalId?: string | null;
  company: string;
  title: string;
  applicationUrl?: string | null;
  status?: string | null;
  expiresAt?: Date | null;
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function buildJobDedupeKey(input: JobIdentity): string {
  const company = normalize(input.company);
  const title = normalize(input.title);
  const url = normalize(input.applicationUrl).replace(/\/+$/, "");
  const externalId = (input.externalId ?? "").trim();
  const source = normalize(input.source);
  const basis = externalId
    ? `ext:${source}:${externalId}`
    : `listing:${company}:${title}:${url}`;

  return createHash("sha256").update(basis).digest("hex");
}

export function isJobExpired(
  job: Pick<JobIdentity, "status" | "expiresAt">,
  now = new Date(),
): boolean {
  if (job.status === "expired" || job.status === "closed") return true;
  if (job.expiresAt && job.expiresAt.getTime() < now.getTime()) return true;
  return false;
}
