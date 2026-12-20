import { Schema, Types } from "mongoose";
import { JOB_SOURCE_TYPES } from "@/config/domain";
import { isHttpUrl } from "@/models/shared";
import { registerModel } from "@/models/register";

export interface IJobSource {
  user: Types.ObjectId;
  name: string;
  type: (typeof JOB_SOURCE_TYPES)[number];
  enabled: boolean;
  config: {
    endpoint?: string;
    feedUrl?: string;
    careerPageUrl?: string;
    notes?: string;
  };
  lastRunAt?: Date;
  lastStatus: "idle" | "ok" | "error";
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobSourceSchema = new Schema<IJobSource>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: JOB_SOURCE_TYPES, required: true },
    enabled: { type: Boolean, default: true },
    config: {
      endpoint: {
        type: String,
        trim: true,
        validate: { validator: isHttpUrl, message: "Endpoint must be http(s)." },
      },
      feedUrl: {
        type: String,
        trim: true,
        validate: { validator: isHttpUrl, message: "Feed URL must be http(s)." },
      },
      careerPageUrl: {
        type: String,
        trim: true,
        validate: { validator: isHttpUrl, message: "Career page URL must be http(s)." },
      },
      notes: { type: String, maxlength: 500 },
    },
    lastRunAt: { type: Date },
    lastStatus: {
      type: String,
      enum: ["idle", "ok", "error"],
      default: "idle",
    },
    lastError: { type: String, maxlength: 500 },
  },
  { timestamps: true, collection: "job_sources" },
);

jobSourceSchema.index({ user: 1, type: 1, name: 1 }, { unique: true });
jobSourceSchema.index({ user: 1, enabled: 1 });

export const JobSource = registerModel<IJobSource>("JobSource", jobSourceSchema);
