import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { isTargetRole, normalizeFeed, plainText, PUBLIC_FEEDS, type DiscoveredJob } from "@/lib/jobs/public-feeds";
import { connectDB } from "@/lib/mongodb/connection";
import { AIAnalysis } from "@/models/ai-analysis";
import { Application } from "@/models/application";
import { CandidateProfile } from "@/models/candidate-profile";
import { Job } from "@/models/job";
import { JobSource } from "@/models/job-source";
import { Resume } from "@/models/resume";
import { UserPreference } from "@/models/user-preference";
import { scoreAgainstProfile } from "@/services/matching/rules-match";
import { buildJobDedupeKey } from "@/services/jobs/dedupe";

const FRESH_MS = 6 * 60 * 60 * 1000;
const PER_FEED = 15;

export interface DiscoverResult {
  skipped: boolean;
  fetched: number;
  created: number;
  saved: number;
  errors: string[];
}

async function readFeed(name: string, endpoint: string): Promise<DiscoveredJob[]> {
  const response = await fetch(endpoint, {
    headers: {
      accept: "application/json",
      "user-agent": "JobPilotAI/1.0 (personal job search)",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${name} returned ${response.status}.`);
  return normalizeFeed(name, await response.json());
}

export async function discoverJobs(userId: Types.ObjectId, options: { force?: boolean } = {}): Promise<DiscoverResult> {
  await connectDB();
  const sources = await Promise.all(PUBLIC_FEEDS.map((feed) => JobSource.findOneAndUpdate(
    { user: userId, type: "public_api", name: feed.name },
    {
      $set: { user: userId, enabled: true, config: { endpoint: feed.endpoint } },
    },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  )));

  const fresh = sources.every((source) => (
    source.lastStatus === "ok"
    && source.lastRunAt
    && Date.now() - source.lastRunAt.getTime() < FRESH_MS
  ));
  if (fresh && !options.force) {
    return { skipped: true, fetched: 0, created: 0, saved: 0, errors: [] };
  }

  const [profile, preference, master] = await Promise.all([
    CandidateProfile.findOne({ user: userId }).lean(),
    UserPreference.findOne({ user: userId }).lean(),
    Resume.findOne({ user: userId, isMaster: true }).select("_id").lean(),
  ]);
  const skills = profile?.skills ?? [];
  const titles = preference?.jobTitles?.length ? preference.jobTitles : ["Frontend Engineer"];
  const threshold = preference?.matchThreshold ?? 70;
  let fetched = 0;
  let created = 0;
  let saved = 0;
  const errors: string[] = [];

  for (const source of sources) {
    const feed = PUBLIC_FEEDS.find((item) => item.name === source.name);
    if (!feed) continue;
    try {
      const jobs = (await readFeed(feed.name, feed.endpoint))
        .filter((item) => isTargetRole({ title: item.title, tags: item.tags, titles }))
        .slice(0, PER_FEED);
      fetched += jobs.length;
      for (const item of jobs) {
        const description = plainText(item.description);
        const dedupeKey = buildJobDedupeKey({
          source: feed.name,
          externalId: item.externalId || undefined,
          company: item.company,
          title: item.title,
          applicationUrl: item.applicationUrl,
        });
        let job = await Job.findOne({ user: userId, dedupeKey });
        if (!job) {
          try {
            job = await Job.create({
              user: userId,
              source: source._id,
              externalId: item.externalId || undefined,
              dedupeKey,
              title: item.title,
              company: item.company,
              location: item.location,
              workMode: item.workMode,
              employmentType: item.employmentType,
              description,
              requiredSkills: item.tags.slice(0, 12),
              applicationUrl: item.applicationUrl,
              sourceLabel: feed.name,
              postedAt: item.postedAt,
              salary: item.salaryMin || item.salaryMax
                ? {
                    min: item.salaryMin,
                    max: item.salaryMax,
                    currency: item.currency ?? "USD",
                    period: "year" as const,
                  }
                : undefined,
              discoveredAt: new Date(),
              contentHash: createHash("sha256").update(description).digest("hex"),
            });
            created += 1;
          } catch (error) {
            if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
            job = await Job.findOne({ user: userId, dedupeKey });
          }
        }
        if (!job) continue;

        const scored = scoreAgainstProfile({
          skills,
          yearsOfExperience: profile?.yearsOfExperience,
          titles,
          job: { ...item, description },
        });
        const existing = await AIAnalysis.findOne({ user: userId, job: job._id }).select("provider");
        if (!existing || existing.provider === "rules" || !existing.provider) {
          await AIAnalysis.findOneAndUpdate(
            { user: userId, job: job._id },
            { $set: { user: userId, job: job._id, ...scored } },
            { upsert: true, setDefaultsOnInsert: true },
          );
        }
        if (scored.matchScore >= threshold) {
          const result = await Application.updateOne(
            { user: userId, job: job._id },
            {
              $setOnInsert: {
                user: userId,
                job: job._id,
                company: job.company,
                position: job.title,
                jobUrl: job.applicationUrl,
                resume: master?._id,
                status: "saved",
                history: [{ status: "saved", at: new Date(), note: "Saved automatically from a public job feed" }],
              },
            },
            { upsert: true },
          );
          if (result.upsertedCount) saved += 1;
        } else {
          await Application.deleteOne({
            user: userId,
            job: job._id,
            status: "saved",
            history: { $size: 1 },
          });
        }
      }
      const stored = await Job.find({ user: userId, sourceLabel: feed.name }).select("+description title location workMode requiredSkills");
      for (const storedJob of stored) {
        if (!isTargetRole({ title: storedJob.title, titles })) {
          await Application.deleteOne({ user: userId, job: storedJob._id, status: "saved", history: { $size: 1 } });
          const kept = await Application.exists({ user: userId, job: storedJob._id });
          if (kept) continue;
          await AIAnalysis.deleteOne({ user: userId, job: storedJob._id });
          await Job.deleteOne({ _id: storedJob._id, user: userId });
          continue;
        }
        const scored = scoreAgainstProfile({
          skills,
          yearsOfExperience: profile?.yearsOfExperience,
          titles,
          job: {
            title: storedJob.title,
            description: storedJob.description,
            location: storedJob.location,
            tags: storedJob.requiredSkills,
            workMode: storedJob.workMode,
          },
        });
        await AIAnalysis.findOneAndUpdate(
          { user: userId, job: storedJob._id, provider: { $in: ["rules", null] } },
          { $set: { user: userId, job: storedJob._id, ...scored } },
          { upsert: true },
        );
        if (scored.matchScore < threshold) {
          await Application.deleteOne({ user: userId, job: storedJob._id, status: "saved", history: { $size: 1 } });
        }
      }
      source.lastRunAt = new Date();
      source.lastStatus = "ok";
      source.lastError = undefined;
      await source.save();
    } catch (error) {
      source.lastRunAt = new Date();
      source.lastStatus = "error";
      source.lastError = error instanceof Error ? error.message : "Fetch failed";
      await source.save();
      errors.push(source.lastError);
    }
  }

  revalidatePath("/jobs");
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  return { skipped: false, fetched, created, saved, errors };
}
