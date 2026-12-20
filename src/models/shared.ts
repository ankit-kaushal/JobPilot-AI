import { Schema } from "mongoose";
import { EMPLOYMENT_TYPES, SALARY_PERIODS, WORK_MODES } from "@/config/domain";

export const salarySchema = new Schema(
  {
    min: { type: Number, min: 0 },
    max: { type: Number, min: 0 },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: "INR",
      minlength: 3,
      maxlength: 3,
    },
    period: { type: String, enum: SALARY_PERIODS, default: "year" },
  },
  { _id: false },
);

export const employmentPreferencesSchema = new Schema(
  {
    workModes: { type: [String], enum: WORK_MODES, default: [] },
    employmentTypes: { type: [String], enum: EMPLOYMENT_TYPES, default: [] },
    titles: { type: [String], default: [] },
  },
  { _id: false },
);

export function isHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
