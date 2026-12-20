import { rm } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/mongodb/connection";
import { sanitizeMongoError } from "../src/lib/mongodb/errors";
import { AIAnalysis } from "../src/models/ai-analysis";
import { Application } from "../src/models/application";
import { CandidateProfile } from "../src/models/candidate-profile";
import { FollowUp } from "../src/models/follow-up";
import { Job } from "../src/models/job";
import { JobSource } from "../src/models/job-source";
import { Resume } from "../src/models/resume";
import { User } from "../src/models/user";
import { UserPreference } from "../src/models/user-preference";

async function clear() {
  const connection = await connectDB();

  const [
    users,
    candidateProfiles,
    preferences,
    jobs,
    jobSources,
    resumes,
    applications,
    analyses,
    followUps,
  ] = await Promise.all([
    User.deleteMany({}),
    CandidateProfile.deleteMany({}),
    UserPreference.deleteMany({}),
    Job.deleteMany({}),
    JobSource.deleteMany({}),
    Resume.deleteMany({}),
    Application.deleteMany({}),
    AIAnalysis.deleteMany({}),
    FollowUp.deleteMany({}),
  ]);

  const interviewsResult = await connection.connection.db
    ?.collection("interviews")
    .deleteMany({})
    .catch(() => ({ deletedCount: 0 }));

  await rm(path.join(process.cwd(), "uploads"), { recursive: true, force: true });

  console.log(
    JSON.stringify(
      {
        cleared: true,
        deleted: {
          users: users.deletedCount,
          candidateProfiles: candidateProfiles.deletedCount,
          preferences: preferences.deletedCount,
          jobs: jobs.deletedCount,
          jobSources: jobSources.deletedCount,
          resumes: resumes.deletedCount,
          applications: applications.deletedCount,
          analyses: analyses.deletedCount,
          followUps: followUps.deletedCount,
          interviews: interviewsResult?.deletedCount ?? 0,
        },
      },
      null,
      2,
    ),
  );
}

clear()
  .catch((error: unknown) => {
    console.error(sanitizeMongoError(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
