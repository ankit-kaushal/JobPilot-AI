import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { parsePagination } from "@/lib/mongodb/pagination";
import { connectDB } from "@/lib/mongodb/connection";
import { EMPLOYMENT_TYPES, JOB_STATUSES, WORK_MODES } from "@/config/domain";
import { parseJobJson, parseRss, type FeedJob } from "@/lib/jobs/rss";
import { AIAnalysis } from "@/models/ai-analysis";
import { Job } from "@/models/job";
import { JobSource } from "@/models/job-source";
import { buildJobDedupeKey, isJobExpired } from "@/services/jobs/dedupe";

function optionalUrl(value: unknown): string | undefined {
  const text = String(value ?? "").trim();
  if (!text) return undefined;
  const url = new URL(text);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Use an http or https URL.");
  }
  return url.toString();
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const text = String(value ?? "");
  return (allowed as readonly string[]).includes(text) ? text as T : fallback;
}

function skills(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
}

export async function listJobs(userId: Types.ObjectId, query: URLSearchParams) {
  await connectDB();
  await Job.updateMany(
    { user: userId, status: "active", expiresAt: { $lt: new Date() } },
    { $set: { status: "expired" } },
  );
  const { page, limit, skip } = parsePagination({
    page: query.get("page"),
    limit: query.get("limit"),
  });
  const filter: Record<string, unknown> = { user: userId };
  const q = query.get("q")?.trim();
  if (q) {
    const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: pattern }, { company: pattern }, { requiredSkills: pattern }];
  }
  const status = query.get("status");
  if (status) filter.status = status;
  const workMode = query.get("workMode");
  if (workMode) filter.workMode = workMode;
  const sortKey = query.get("sort") === "company" ? "company" : "discoveredAt";
  const [items, total] = await Promise.all([
    Job.find(filter).sort({ [sortKey]: sortKey === "company" ? 1 : -1 }).skip(skip).limit(limit).lean(),
    Job.countDocuments(filter),
  ]);
  const analyses = await AIAnalysis.find({
    user: userId,
    job: { $in: items.map((job) => job._id) },
  }).select("job matchScore recommendation").lean();
  const scores = new Map(analyses.map((item) => [String(item.job), item]));
  return {
    items: items.map((job) => {
      const analysis = scores.get(String(job._id));
      return {
        ...job,
        id: String(job._id),
        expired: isJobExpired(job),
        matchScore: analysis?.matchScore,
        recommendation: analysis?.recommendation,
      };
    }),
    page,
    limit,
    total,
  };
}

export async function getJob(userId: Types.ObjectId, id: string) {
  await connectDB();
  const job = await Job.findOne({ _id: id, user: userId }).select("+description").lean();
  if (!job) throw new Error("Job not found.");
  const analysis = await AIAnalysis.findOne({ user: userId, job: job._id }).lean();
  return { job: { ...job, id: String(job._id) }, analysis };
}

export async function saveJob(userId: Types.ObjectId, input: Record<string, unknown>, id?: string) {
  await connectDB();
  const title = String(input.title ?? "").trim();
  const company = String(input.company ?? "").trim();
  if (!title || !company) throw new Error("Title and company are required.");
  const applicationUrl = optionalUrl(input.applicationUrl);
  const description = String(input.description ?? "");
  const payload = {
    title,
    company,
    location: String(input.location ?? "").trim() || undefined,
    workMode: oneOf(input.workMode, [...WORK_MODES, "unspecified"] as const, "unspecified"),
    employmentType: oneOf(input.employmentType, [...EMPLOYMENT_TYPES, "unspecified"] as const, "unspecified"),
    description,
    requiredSkills: skills(input.requiredSkills),
    applicationUrl,
    sourceLabel: String(input.sourceLabel ?? "Manual").trim() || "Manual",
    experienceMin: input.experienceMin === "" || input.experienceMin == null ? undefined : Number(input.experienceMin),
    experienceMax: input.experienceMax === "" || input.experienceMax == null ? undefined : Number(input.experienceMax),
    salary: input.salaryMin || input.salaryMax
      ? {
          min: input.salaryMin ? Number(input.salaryMin) : undefined,
          max: input.salaryMax ? Number(input.salaryMax) : undefined,
          currency: String(input.currency ?? "INR").toUpperCase(),
          period: "year" as const,
        }
      : undefined,
    postedAt: input.postedAt ? new Date(String(input.postedAt)) : undefined,
    expiresAt: input.expiresAt ? new Date(String(input.expiresAt)) : undefined,
    contentHash: createHash("sha256").update(description).digest("hex"),
    status: isJobExpired({
      status: oneOf(input.status, JOB_STATUSES, "active"),
      expiresAt: input.expiresAt ? new Date(String(input.expiresAt)) : null,
    }) ? "expired" : oneOf(input.status, JOB_STATUSES, "active"),
  };

  if (id) {
    const job = await Job.findOneAndUpdate({ _id: id, user: userId }, { $set: payload }, { new: true, runValidators: true });
    if (!job) throw new Error("Job not found.");
    revalidatePath("/jobs");
    revalidatePath("/dashboard");
    return job;
  }

  try {
    const job = await Job.create({
      ...payload,
      user: userId,
      dedupeKey: buildJobDedupeKey({
        source: payload.sourceLabel,
        company,
        title,
        applicationUrl,
      }),
      discoveredAt: new Date(),
    });
    revalidatePath("/jobs");
    revalidatePath("/dashboard");
    return job;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new Error("This job is already in your list.");
    }
    throw error;
  }
}

export async function removeJob(userId: Types.ObjectId, id: string) {
  await connectDB();
  const result = await Job.deleteOne({ _id: id, user: userId });
  if (!result.deletedCount) throw new Error("Job not found.");
  revalidatePath("/jobs");
  revalidatePath("/dashboard");
}

export async function listSources(userId: Types.ObjectId) {
  await connectDB();
  return JobSource.find({ user: userId }).sort({ name: 1 }).lean();
}

export async function addSource(userId: Types.ObjectId, input: Record<string, unknown>) {
  await connectDB();
  const type = String(input.type ?? "rss");
  if (type !== "rss" && type !== "public_api") {
    throw new Error("Only an RSS feed or a public JSON API can be fetched. Paste other jobs manually.");
  }
  const endpoint = optionalUrl(input.endpoint);
  if (!endpoint) throw new Error("A feed or API URL is required.");
  const source = await JobSource.findOneAndUpdate(
    { user: userId, type, name: String(input.name ?? "Feed").trim() || "Feed" },
    {
      $set: {
        user: userId,
        enabled: true,
        config: type === "rss" ? { feedUrl: endpoint } : { endpoint },
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
  return source;
}

async function readFeed(source: { name: string; type: string; config?: { feedUrl?: string; endpoint?: string } }): Promise<FeedJob[]> {
  const url = source.type === "rss" ? source.config?.feedUrl : source.config?.endpoint;
  if (!url) throw new Error("This source has no URL.");
  const response = await fetch(url, { headers: { accept: source.type === "rss" ? "application/rss+xml, application/xml, text/xml" : "application/json" } });
  if (!response.ok) throw new Error("The feed could not be fetched.");
  if (source.type === "rss") return parseRss(await response.text(), source.name);
  return parseJobJson(await response.json(), source.name);
}

export async function fetchSource(userId: Types.ObjectId, sourceId: string) {
  await connectDB();
  const source = await JobSource.findOne({ _id: sourceId, user: userId });
  if (!source) throw new Error("Source not found.");
  if (source.type !== "rss" && source.type !== "public_api") {
    throw new Error("Career pages are not scraped. Add that role manually or provide an RSS/JSON feed.");
  }
  try {
    const jobs = await readFeed(source);
    let created = 0;
    for (const item of jobs) {
      try {
        await Job.create({
          user: userId,
          source: source._id,
          dedupeKey: buildJobDedupeKey({
            source: source.name,
            externalId: item.applicationUrl,
            company: item.company,
            title: item.title,
            applicationUrl: item.applicationUrl,
          }),
          title: item.title,
          company: item.company,
          location: item.location,
          description: item.description,
          applicationUrl: item.applicationUrl,
          sourceLabel: source.name,
          discoveredAt: new Date(),
          contentHash: createHash("sha256").update(item.description).digest("hex"),
        });
        created += 1;
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
      }
    }
    source.lastRunAt = new Date();
    source.lastStatus = "ok";
    source.lastError = undefined;
    await source.save();
    revalidatePath("/jobs");
    revalidatePath("/dashboard");
    return { fetched: jobs.length, created };
  } catch (error) {
    source.lastRunAt = new Date();
    source.lastStatus = "error";
    source.lastError = error instanceof Error ? error.message : "Fetch failed";
    await source.save();
    throw error;
  }
}
