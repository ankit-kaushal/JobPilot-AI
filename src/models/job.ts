import { Schema, Types } from "mongoose";
import { EMPLOYMENT_TYPES, JOB_STATUSES, WORK_MODES } from "@/config/domain";
import { isHttpUrl, salarySchema } from "@/models/shared";
import { registerModel } from "@/models/register";

export interface IJob {
  user: Types.ObjectId;
  source?: Types.ObjectId;
  externalId?: string;
  dedupeKey: string;
  title: string;
  company: string;
  location?: string;
  workMode: (typeof WORK_MODES)[number] | "unspecified";
  experienceMin?: number;
  experienceMax?: number;
  salary?: {
    min?: number;
    max?: number;
    currency: string;
    period: "year" | "month" | "hour";
  };
  description: string;
  requiredSkills: string[];
  employmentType: (typeof EMPLOYMENT_TYPES)[number] | "unspecified";
  postedAt?: Date;
  applicationUrl?: string;
  sourceLabel: string;
  status: (typeof JOB_STATUSES)[number];
  discoveredAt: Date;
  expiresAt?: Date;
  contentHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    source: { type: Schema.Types.ObjectId, ref: "JobSource" },
    externalId: { type: String, trim: true, maxlength: 180 },
    dedupeKey: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    company: { type: String, required: true, trim: true, maxlength: 180 },
    location: { type: String, trim: true, maxlength: 120 },
    workMode: {
      type: String,
      enum: [...WORK_MODES, "unspecified"],
      default: "unspecified",
    },
    experienceMin: { type: Number, min: 0, max: 80 },
    experienceMax: { type: Number, min: 0, max: 80 },
    salary: { type: salarySchema },
    description: { type: String, default: "", select: false },
    requiredSkills: { type: [String], default: [] },
    employmentType: {
      type: String,
      enum: [...EMPLOYMENT_TYPES, "unspecified"],
      default: "unspecified",
    },
    postedAt: { type: Date },
    applicationUrl: {
      type: String,
      trim: true,
      validate: { validator: isHttpUrl, message: "Application URL must be http(s)." },
    },
    sourceLabel: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: JOB_STATUSES, default: "active", required: true },
    discoveredAt: { type: Date, default: Date.now, required: true },
    expiresAt: { type: Date },
    contentHash: { type: String, maxlength: 128 },
  },
  { timestamps: true, collection: "jobs" },
);

jobSchema.index({ dedupeKey: 1 }, { unique: true });
jobSchema.index({ user: 1, status: 1, discoveredAt: -1 });
jobSchema.index({ user: 1, company: 1 });
jobSchema.index({ user: 1, postedAt: -1 });
jobSchema.index({ requiredSkills: 1 });
jobSchema.index({ title: "text", company: "text", requiredSkills: "text" });

export const Job = registerModel<IJob>("Job", jobSchema);
