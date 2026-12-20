import { Schema, Types } from "mongoose";
import { MATCH_RECOMMENDATIONS } from "@/config/domain";
import { registerModel } from "@/models/register";

export interface IAIAnalysis {
  user: Types.ObjectId;
  job: Types.ObjectId;
  matchScore: number;
  skillMatch: number;
  experienceMatch: number;
  locationMatch: number;
  seniorityMatch: number;
  matchingSkills: string[];
  missingSkills: string[];
  recommendation: (typeof MATCH_RECOMMENDATIONS)[number];
  eligibility?: string;
  reason: string;
  reasonsToApply: string[];
  concerns: string[];
  provider?: string;
  model?: string;
  createdAt: Date;
  updatedAt: Date;
}

const scoreField = { type: Number, required: true, min: 0, max: 100 };

const aiAnalysisSchema = new Schema<IAIAnalysis>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    job: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    matchScore: scoreField,
    skillMatch: scoreField,
    experienceMatch: scoreField,
    locationMatch: scoreField,
    seniorityMatch: scoreField,
    matchingSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    recommendation: { type: String, enum: MATCH_RECOMMENDATIONS, required: true },
    eligibility: { type: String, maxlength: 2_000 },
    reason: { type: String, required: true, maxlength: 2_000 },
    reasonsToApply: { type: [String], default: [] },
    concerns: { type: [String], default: [] },
    provider: { type: String, trim: true, maxlength: 40 },
    model: { type: String, trim: true, maxlength: 80 },
  },
  { timestamps: true, collection: "ai_analyses" },
);

aiAnalysisSchema.index({ user: 1, job: 1 }, { unique: true });
aiAnalysisSchema.index({ user: 1, matchScore: -1 });

export const AIAnalysis = registerModel<IAIAnalysis>("AIAnalysis", aiAnalysisSchema);
