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

async function check() {
  const connection = await connectDB();
  const counts = {
    users: await User.countDocuments(),
    candidateProfiles: await CandidateProfile.countDocuments(),
    preferences: await UserPreference.countDocuments(),
    jobs: await Job.countDocuments(),
    jobSources: await JobSource.countDocuments(),
    resumes: await Resume.countDocuments(),
    applications: await Application.countDocuments(),
    analyses: await AIAnalysis.countDocuments(),
    followUps: await FollowUp.countDocuments(),
  };

  console.log(
    JSON.stringify(
      {
        ok: connection.connection.readyState === 1,
        database: connection.connection.name,
        counts,
      },
      null,
      2,
    ),
  );
}

check()
  .catch((error: unknown) => {
    console.error(sanitizeMongoError(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
