import { Schema, Types } from "mongoose";
import { APPLICATION_STATUSES } from "@/config/domain";
import { isHttpUrl } from "@/models/shared";
import { registerModel } from "@/models/register";

const historySchema = new Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    at: { type: Date, required: true, default: Date.now },
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const commentSchema = new Schema(
  {
    step: { type: String, enum: APPLICATION_STATUSES, required: true },
    text: { type: String, required: true, trim: true, maxlength: 2_000 },
    createdAt: { type: Date, required: true, default: Date.now },
  },
);

const recruiterSchema = new Schema(
  {
    name: { type: String, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 180 },
    phone: { type: String, trim: true, maxlength: 30 },
  },
  { _id: false },
);

const coverLetterSchema = new Schema(
  {
    body: { type: String, maxlength: 20_000 },
    updatedAt: { type: Date },
  },
  { _id: false },
);

export interface IApplicationComment {
  _id?: Types.ObjectId;
  step: (typeof APPLICATION_STATUSES)[number];
  text: string;
  createdAt: Date;
}

export interface IApplication {
  user: Types.ObjectId;
  job: Types.ObjectId;
  company: string;
  position: string;
  jobUrl?: string;
  appliedAt?: Date;
  resume?: Types.ObjectId;
  coverLetter?: { body: string; updatedAt: Date };
  status: (typeof APPLICATION_STATUSES)[number];
  recruiter?: { name?: string; email?: string; phone?: string };
  notes?: string;
  screeningAnswers: Array<{ question: string; answer: string; confidence?: string }>;
  followUpDate?: Date;
  history: Array<{ status: string; at: Date; note?: string }>;
  comments: IApplicationComment[];
  createdAt: Date;
  updatedAt: Date;
}

const applicationSchema = new Schema<IApplication>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    job: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    company: { type: String, required: true, trim: true, maxlength: 180 },
    position: { type: String, required: true, trim: true, maxlength: 180 },
    jobUrl: {
      type: String,
      trim: true,
      validate: { validator: isHttpUrl, message: "Job URL must be http(s)." },
    },
    appliedAt: { type: Date },
    resume: { type: Schema.Types.ObjectId, ref: "Resume" },
    coverLetter: { type: coverLetterSchema, select: false },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
      default: "discovered",
    },
    recruiter: { type: recruiterSchema },
    notes: { type: String, maxlength: 10_000, select: false },
    screeningAnswers: {
      type: [
        new Schema(
          {
            question: { type: String, required: true, maxlength: 500 },
            answer: { type: String, required: true, maxlength: 4_000 },
            confidence: { type: String, enum: ["high", "medium", "low"] },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    followUpDate: { type: Date },
    history: { type: [historySchema], default: [] },
    comments: { type: [commentSchema], default: [] },
  },
  { timestamps: true, collection: "applications" },
);

applicationSchema.index({ user: 1, job: 1 }, { unique: true });
applicationSchema.index({ user: 1, status: 1, updatedAt: -1 });
applicationSchema.index({ user: 1, appliedAt: -1 });
applicationSchema.index({ user: 1, followUpDate: 1 });

export const Application = registerModel<IApplication>(
  "Application",
  applicationSchema,
);
