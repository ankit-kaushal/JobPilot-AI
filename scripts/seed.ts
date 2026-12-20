import mongoose from "mongoose";
import { connectDB } from "../src/lib/mongodb/connection";
import { sanitizeMongoError } from "../src/lib/mongodb/errors";
import { CandidateProfile } from "../src/models/candidate-profile";
import { User } from "../src/models/user";
import { UserPreference } from "../src/models/user-preference";
import { ownerSeed, preferenceSeed, profileSeed } from "./profile-data";

async function seed() {
  await connectDB();

  const existingUser = await User.findOne({ role: "owner" });
  const user =
    existingUser ??
    (await User.create({
      name: ownerSeed.name,
      role: ownerSeed.role,
    }));

  const existingProfile = await CandidateProfile.exists({ user: user._id });
  if (!existingProfile) {
    await CandidateProfile.create({ user: user._id, ...profileSeed });
  }

  const existingPreference = await UserPreference.exists({ user: user._id });
  if (!existingPreference) {
    await UserPreference.create({ user: user._id, ...preferenceSeed });
  }

  console.log(
    JSON.stringify(
      {
        user: existingUser ? "already present" : "created",
        profile: existingProfile ? "already present" : "created",
        preferences: existingPreference ? "already present" : "created",
      },
      null,
      2,
    ),
  );
}

seed()
  .catch((error: unknown) => {
    console.error(sanitizeMongoError(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
