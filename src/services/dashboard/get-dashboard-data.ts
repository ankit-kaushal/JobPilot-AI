import { io } from "next/cache";
import { Types } from "mongoose";
import { DEFAULT_MATCH_THRESHOLD, SUBMITTED_APPLICATION_STATUSES } from "@/config/domain";
import { sanitizeMongoError } from "@/lib/mongodb/errors";
import { connectDB } from "@/lib/mongodb/connection";
import {
  formatWeekLabel,
  greetingFor,
  recentWeekKeys,
  startOfWeekKey,
} from "@/lib/utils/dates";
import { AIAnalysis } from "@/models/ai-analysis";
import { Application } from "@/models/application";
import { CandidateProfile } from "@/models/candidate-profile";
import { FollowUp } from "@/models/follow-up";
import { Job } from "@/models/job";
import { User } from "@/models/user";
import { UserPreference } from "@/models/user-preference";
import type {
  ActivityPoint,
  DashboardData,
  DashboardResult,
  DashboardStats,
  MatchBucket,
  RecentApplication,
  RecentJob,
  UpcomingFollowUp,
} from "@/types/dashboard";

const MATCH_BUCKETS = [
  { min: 0, label: "0–20" },
  { min: 21, label: "21–40" },
  { min: 41, label: "41–60" },
  { min: 61, label: "61–80" },
  { min: 81, label: "81–100" },
] as const;

const EMPTY_STATS: DashboardStats = {
  jobsDiscovered: 0,
  relevantJobs: 0,
  jobsSaved: 0,
  applicationsPrepared: 0,
  applicationsSubmitted: 0,
  interviews: 0,
  offers: 0,
  rejections: 0,
};

interface DailyCount {
  _id: string;
  count: number;
}

interface BucketCount {
  _id: number;
  count: number;
}

interface JobListItem {
  _id: Types.ObjectId;
  title: string;
  company: string;
  location?: string;
  workMode: string;
  status: string;
  sourceLabel: string;
  discoveredAt: Date;
}

interface ApplicationListItem {
  _id: Types.ObjectId;
  company: string;
  position: string;
  status: string;
  appliedAt?: Date;
  jobUrl?: string;
}

interface FollowUpListItem {
  _id: Types.ObjectId;
  dueAt: Date;
  note?: string;
  application?: { company?: string; position?: string } | Types.ObjectId | null;
}

function emptyDashboard(profileReady: boolean): DashboardData {
  return {
    ok: true,
    profileReady,
    greeting: greetingFor(new Date()),
    greetingName: null,
    specialization: null,
    matchThreshold: DEFAULT_MATCH_THRESHOLD,
    stats: EMPTY_STATS,
    recentJobs: [],
    recentApplications: [],
    upcomingFollowUps: [],
    activity: buildActivity([], []),
    matchDistribution: emptyBuckets(),
  };
}

function emptyBuckets(): MatchBucket[] {
  return MATCH_BUCKETS.map((bucket) => ({ label: bucket.label, count: 0 }));
}

function buildActivity(
  discovered: DailyCount[],
  submitted: DailyCount[],
): ActivityPoint[] {
  const keys = recentWeekKeys(8);
  const discoveredByWeek = rollUp(discovered);
  const submittedByWeek = rollUp(submitted);

  return keys.map((key) => ({
    key,
    label: formatWeekLabel(key),
    discovered: discoveredByWeek.get(key) ?? 0,
    submitted: submittedByWeek.get(key) ?? 0,
  }));
}

function rollUp(rows: DailyCount[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const week = startOfWeekKey(row._id);
    totals.set(week, (totals.get(week) ?? 0) + row.count);
  }
  return totals;
}

function mapJob(job: JobListItem): RecentJob {
  return {
    id: job._id.toString(),
    title: job.title,
    company: job.company,
    location: job.location ?? null,
    workMode: job.workMode,
    status: job.status,
    sourceLabel: job.sourceLabel,
    discoveredAt: job.discoveredAt.toISOString(),
  };
}

function mapApplication(application: ApplicationListItem): RecentApplication {
  return {
    id: application._id.toString(),
    company: application.company,
    position: application.position,
    status: application.status,
    appliedAt: application.appliedAt ? application.appliedAt.toISOString() : null,
    jobUrl: application.jobUrl ?? null,
  };
}

function mapFollowUp(followUp: FollowUpListItem): UpcomingFollowUp {
  const application = followUp.application;
  const company =
    application && !(application instanceof Types.ObjectId) && "company" in application
      ? (application.company ?? "Application")
      : "Application";
  const position =
    application && !(application instanceof Types.ObjectId) && "position" in application
      ? (application.position ?? "")
      : "";

  return {
    id: followUp._id.toString(),
    dueAt: followUp.dueAt.toISOString(),
    note: followUp.note ?? null,
    company,
    position,
  };
}

export async function getDashboardData(): Promise<DashboardResult> {
  await io();

  try {
    await connectDB();
    const owner = await User.findOne({ role: "owner" }).select("_id").lean<{
      _id: Types.ObjectId;
    } | null>();

    if (!owner) return emptyDashboard(false);

    const preference = await UserPreference.findOne({ user: owner._id })
      .select("matchThreshold")
      .lean<{ matchThreshold?: number } | null>();
    const matchThreshold = preference?.matchThreshold ?? DEFAULT_MATCH_THRESHOLD;
    const userId = owner._id;
    const since = new Date();
    since.setDate(since.getDate() - 7 * 8);

    const [
      jobsDiscovered,
      jobsSaved,
      applicationsPrepared,
      applicationsSubmitted,
      interviews,
      offers,
      rejections,
      relevantRows,
      recentJobs,
      recentApplications,
      upcomingFollowUps,
      discoveredDaily,
      submittedDaily,
      matchRows,
      profile,
    ] = await Promise.all([
      Job.countDocuments({ user: userId }),
      Application.countDocuments({ user: userId, status: "saved" }),
      Application.countDocuments({ user: userId, status: "ready_to_apply" }),
      Application.countDocuments({
        user: userId,
        status: { $in: SUBMITTED_APPLICATION_STATUSES },
      }),
      Application.countDocuments({ user: userId, status: "interview" }),
      Application.countDocuments({ user: userId, status: "offer" }),
      Application.countDocuments({ user: userId, status: "rejected" }),
      AIAnalysis.aggregate<{ count: number }>([
        { $match: { user: userId, matchScore: { $gte: matchThreshold } } },
        {
          $lookup: {
            from: "jobs",
            localField: "job",
            foreignField: "_id",
            as: "jobDoc",
            pipeline: [{ $project: { status: 1 } }],
          },
        },
        { $unwind: "$jobDoc" },
        { $match: { "jobDoc.status": "active" } },
        { $count: "count" },
      ]),
      Job.find({ user: userId })
        .sort({ discoveredAt: -1 })
        .limit(5)
        .select("title company location workMode status sourceLabel discoveredAt")
        .lean<JobListItem[]>(),
      Application.find({
        user: userId,
        status: { $in: SUBMITTED_APPLICATION_STATUSES },
      })
        .sort({ appliedAt: -1, updatedAt: -1 })
        .limit(5)
        .select("company position status appliedAt jobUrl")
        .lean<ApplicationListItem[]>(),
      FollowUp.find({
        user: userId,
        status: "pending",
        dueAt: { $gte: new Date() },
      })
        .sort({ dueAt: 1 })
        .limit(5)
        .populate("application", "company position")
        .lean<FollowUpListItem[]>(),
      Job.aggregate<DailyCount>([
        { $match: { user: userId, discoveredAt: { $gte: since } } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$discoveredAt",
                timezone: "Asia/Kolkata",
              },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Application.aggregate<DailyCount>([
        {
          $match: {
            user: userId,
            appliedAt: { $gte: since, $ne: null },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$appliedAt",
                timezone: "Asia/Kolkata",
              },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      AIAnalysis.aggregate<BucketCount>([
        { $match: { user: userId } },
        {
          $bucket: {
            groupBy: "$matchScore",
            boundaries: [0, 21, 41, 61, 81, 101],
            default: -1,
            output: { count: { $sum: 1 } },
          },
        },
      ]),
      CandidateProfile.findOne({ user: userId })
        .select("name specialization")
        .lean<{ name?: string; specialization?: string } | null>(),
    ]);

    const counts = new Map(matchRows.map((row) => [row._id, row.count]));

    const greetingName = profile?.name ?? null;
    const firstName = greetingName?.split(" ")[0];

    return {
      ok: true,
      profileReady: Boolean(profile),
      greeting: firstName
        ? `${greetingFor(new Date())}, ${firstName}`
        : greetingFor(new Date()),
      greetingName,
      specialization: profile?.specialization ?? null,
      matchThreshold,
      stats: {
        jobsDiscovered,
        relevantJobs: relevantRows[0]?.count ?? 0,
        jobsSaved,
        applicationsPrepared,
        applicationsSubmitted,
        interviews,
        offers,
        rejections,
      },
      recentJobs: recentJobs.map(mapJob),
      recentApplications: recentApplications.map(mapApplication),
      upcomingFollowUps: upcomingFollowUps.map(mapFollowUp),
      activity: buildActivity(discoveredDaily, submittedDaily),
      matchDistribution: MATCH_BUCKETS.map((bucket) => ({
        label: bucket.label,
        count: counts.get(bucket.min) ?? 0,
      })),
    };
  } catch (error) {
    return { ok: false, message: sanitizeMongoError(error) };
  }
}
