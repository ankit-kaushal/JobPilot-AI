import { Schema, Types } from "mongoose";
import {
  AI_PROVIDERS,
  DEFAULT_MATCH_THRESHOLD,
  EMPLOYMENT_TYPES,
  THEME_MODES,
  WORK_MODES,
} from "@/config/domain";
import { salarySchema } from "@/models/shared";
import { registerModel } from "@/models/register";

export interface IUserPreference {
  user: Types.ObjectId;
  jobTitles: string[];
  preferredLocations: string[];
  workModes: string[];
  employmentTypes: string[];
  salaryExpectation?: {
    min?: number;
    max?: number;
    currency: string;
    period: "year" | "month" | "hour";
  };
  experienceMin?: number;
  experienceMax?: number;
  matchThreshold: number;
  ai: { provider: (typeof AI_PROVIDERS)[number]; model?: string };
  notifications: {
    email: boolean;
    followUpReminders: boolean;
    newMatches: boolean;
  };
  browserAutomation: {
    enabled: boolean;
    autoFill?: boolean;
    requireApproval: boolean;
    headless: boolean;
  };
  theme: (typeof THEME_MODES)[number];
  createdAt: Date;
  updatedAt: Date;
}

const userPreferenceSchema = new Schema<IUserPreference>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    jobTitles: { type: [String], default: [] },
    preferredLocations: { type: [String], default: [] },
    workModes: { type: [String], enum: WORK_MODES, default: [] },
    employmentTypes: { type: [String], enum: EMPLOYMENT_TYPES, default: [] },
    salaryExpectation: { type: salarySchema },
    experienceMin: { type: Number, min: 0, max: 80 },
    experienceMax: { type: Number, min: 0, max: 80 },
    matchThreshold: {
      type: Number,
      min: 0,
      max: 100,
      default: DEFAULT_MATCH_THRESHOLD,
    },
    ai: {
      provider: { type: String, enum: AI_PROVIDERS, default: "gemini" },
      model: { type: String, trim: true, maxlength: 80 },
    },
    notifications: {
      email: { type: Boolean, default: false },
      followUpReminders: { type: Boolean, default: true },
      newMatches: { type: Boolean, default: true },
    },
    browserAutomation: {
      enabled: { type: Boolean, default: false },
      autoFill: { type: Boolean, default: false },
      requireApproval: { type: Boolean, default: true },
      headless: { type: Boolean, default: true },
    },
    theme: { type: String, enum: THEME_MODES, default: "system" },
  },
  { timestamps: true, collection: "user_preferences" },
);

userPreferenceSchema.index({ user: 1 }, { unique: true });

export const UserPreference = registerModel<IUserPreference>(
  "UserPreference",
  userPreferenceSchema,
);
