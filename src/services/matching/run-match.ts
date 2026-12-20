import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/mongodb/connection";
import { AIAnalysis } from "@/models/ai-analysis";
import { Job } from "@/models/job";
import { UserPreference } from "@/models/user-preference";
import { analyzeJobDescription } from "@/services/ai/analyze-job";
import { matchJobToProfile } from "@/services/ai/match-job";
import { profileFacts } from "@/services/profile/profile";

async function loadJob(userId: Types.ObjectId, jobId: string) {
  await connectDB();
  const job = await Job.findOne({ _id: jobId, user: userId }).select("+description");
  if (!job) throw new Error("Job not found.");
  if (!job.description.trim()) throw new Error("Add a job description before running AI.");
  return job;
}

export async function analyzeJob(userId: Types.ObjectId, jobId: string) {
  const job = await loadJob(userId, jobId);
  return analyzeJobDescription({
    title: job.title,
    company: job.company,
    description: job.description,
  });
}

export async function matchJob(userId: Types.ObjectId, jobId: string) {
  const job = await loadJob(userId, jobId);
  const [candidate, preference] = await Promise.all([
    profileFacts(userId),
    UserPreference.findOne({ user: userId }).select("matchThreshold").lean(),
  ]);
  const threshold = preference?.matchThreshold ?? 70;
  const result = await matchJobToProfile({
    candidate,
    threshold,
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      workMode: job.workMode,
      description: job.description,
    },
  });
  const analysis = await AIAnalysis.findOneAndUpdate(
    { user: userId, job: job._id },
    {
      $set: {
        user: userId,
        job: job._id,
        ...result.data,
        reasonsToApply: result.data.reasonsToApply ?? [],
        concerns: result.data.concerns ?? [],
        provider: result.provider,
        model: result.model,
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  revalidatePath("/dashboard");
  revalidatePath(`/jobs/${jobId}`);
  return analysis;
}
