import { Schema } from "mongoose";
import { registerModel } from "@/models/register";

export interface IUser {
  name: string;
  email?: string;
  passwordHash?: string;
  role: "owner";
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 180 },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ["owner"], required: true, default: "owner" },
  },
  { timestamps: true, collection: "users" },
);

userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: "owner" } },
);
userSchema.index({ email: 1 }, { unique: true, sparse: true });

export const User = registerModel<IUser>("User", userSchema);
