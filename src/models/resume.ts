import { Schema, Types } from "mongoose";
import { RESUME_KINDS, RESUME_STATUSES } from "@/config/domain";
import { registerModel } from "@/models/register";

const tailorChangeSchema = new Schema(
  {
    section: { type: String, required: true, trim: true, maxlength: 120 },
    action: { type: String, enum: ["added", "updated", "removed"], required: true },
    before: { type: String, maxlength: 1_000 },
    after: { type: String, maxlength: 1_000 },
    reason: { type: String, required: true, maxlength: 500 },
  },
  { _id: false },
);

export interface IResumeTailorSummary {
  summary?: string;
  addedSkills: string[];
  removedSkills: string[];
  changes: Array<{
    section: string;
    action: "added" | "updated" | "removed";
    before?: string;
    after?: string;
    reason: string;
  }>;
}

export interface IResume {
  user: Types.ObjectId;
  label: string;
  kind: (typeof RESUME_KINDS)[number];
  format: "file" | "latex";
  isMaster: boolean;
  parent?: Types.ObjectId;
  version: number;
  job?: Types.ObjectId;
  file?: {
    fileName: string;
    mimeType: string;
    size: number;
    storageKey: string;
  };
  latexSource?: string;
  jobDescription?: string;
  tailorSummary?: IResumeTailorSummary;
  extractedText?: string;
  excerpt?: string;
  highlights: string[];
  status: (typeof RESUME_STATUSES)[number];
  createdAt: Date;
  updatedAt: Date;
}

const resumeSchema = new Schema<IResume>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    label: { type: String, required: true, trim: true, maxlength: 160 },
    kind: { type: String, enum: RESUME_KINDS, required: true },
    format: { type: String, enum: ["file", "latex"], default: "file" },
    isMaster: { type: Boolean, default: false },
    parent: { type: Schema.Types.ObjectId, ref: "Resume" },
    version: { type: Number, required: true, min: 1, default: 1 },
    job: { type: Schema.Types.ObjectId, ref: "Job" },
    file: {
      fileName: { type: String, trim: true, maxlength: 255 },
      mimeType: { type: String, trim: true, maxlength: 120 },
      size: { type: Number, min: 0 },
      storageKey: { type: String, trim: true, maxlength: 400 },
    },
    latexSource: { type: String, select: false, maxlength: 80_000 },
    jobDescription: { type: String, select: false, maxlength: 25_000 },
    tailorSummary: {
      summary: { type: String, maxlength: 2_000 },
      addedSkills: { type: [String], default: [] },
      removedSkills: { type: [String], default: [] },
      changes: { type: [tailorChangeSchema], default: [] },
    },
    extractedText: { type: String, select: false },
    excerpt: { type: String, maxlength: 500 },
    highlights: { type: [String], default: [] },
    status: { type: String, enum: RESUME_STATUSES, default: "uploaded" },
  },
  { timestamps: true, collection: "resumes" },
);

resumeSchema.index({ user: 1, isMaster: 1 });
resumeSchema.index({ user: 1, parent: 1, version: -1 });
resumeSchema.index({ user: 1, job: 1 });

export const Resume = registerModel<IResume>("Resume", resumeSchema);
