import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb/connection";
import { User } from "@/models/user";

export async function getOwnerId(): Promise<Types.ObjectId> {
  await connectDB();
  const owner = await User.findOneAndUpdate(
    { role: "owner" },
    { $setOnInsert: { name: "Owner", role: "owner" } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  ).select("_id");
  return owner._id;
}
