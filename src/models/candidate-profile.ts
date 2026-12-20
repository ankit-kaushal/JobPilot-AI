import { Schema, Types } from "mongoose";
import { employmentPreferencesSchema, isHttpUrl, salarySchema } from "@/models/shared";
import { registerModel } from "@/models/register";

const educationSchema = new Schema(
  {
    institution: { type: String, required: true, trim: true, maxlength: 160 },
    degree: { type: String, required: true, trim: true, maxlength: 160 },
    field: { type: String, trim: true, maxlength: 160 },
    startYear: { type: Number, min: 1950, max: 2100 },
    endYear: { type: Number, min: 1950, max: 2100 },
  },
  { _id: false },
);

const experienceSchema = new Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 160 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    startDate: { type: Date },
    endDate: { type: Date },
    current: { type: Boolean, default: false },
    summary: { type: String, maxlength: 4_000 },
  },
  { _id: false },
);

const customAnswerSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 500 },
    answer: { type: String, default: "", trim: true, maxlength: 4_000 },
  },
  { _id: false },
);

export const YES_NO_BLANK = ["", "Yes", "No"] as const;

export interface ICandidateProfile {
  user: Types.ObjectId;
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  preferredName?: string;
  fatherName?: string;
  motherName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  pronouns?: string;
  gender?: string;
  headline?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  currentLocation?: string;
  preferredLocations: string[];
  yearsOfExperience?: number;
  specialization?: string;
  workAuthorization?: (typeof YES_NO_BLANK)[number];
  needsSponsorship?: (typeof YES_NO_BLANK)[number];
  willingToRelocate?: (typeof YES_NO_BLANK)[number];
  currentFixedInr?: number;
  currentFixedLpa?: number;
  currentVariableInr?: number;
  currentVariableLpa?: number;
  expectedLpa?: number;
  currentSalary?: {
    min?: number;
    max?: number;
    currency: string;
    period: "year" | "month" | "hour";
  };
  expectedSalary?: {
    min?: number;
    max?: number;
    currency: string;
    period: "year" | "month" | "hour";
  };
  noticePeriod?: string;
  availableStart?: string;
  summary?: string;
  defaultCoverLetter?: string;
  employmentPreferences: {
    workModes: string[];
    employmentTypes: string[];
    titles: string[];
  };
  skills: string[];
  technologies: string[];
  education: Array<{
    institution: string;
    degree: string;
    field?: string;
    startYear?: number;
    endYear?: number;
  }>;
  workExperience: Array<{
    company: string;
    title: string;
    startDate?: Date;
    endDate?: Date;
    current: boolean;
    summary?: string;
  }>;
  customAnswers: Array<{
    question: string;
    answer: string;
  }>;
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  websiteUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const candidateProfileSchema = new Schema<ICandidateProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    firstName: { type: String, trim: true, maxlength: 80 },
    middleName: { type: String, trim: true, maxlength: 80 },
    lastName: { type: String, trim: true, maxlength: 80 },
    preferredName: { type: String, trim: true, maxlength: 80 },
    fatherName: { type: String, trim: true, maxlength: 120 },
    motherName: { type: String, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 180 },
    phone: { type: String, trim: true, maxlength: 30 },
    dateOfBirth: { type: String, trim: true, maxlength: 20 },
    pronouns: { type: String, trim: true, maxlength: 40 },
    gender: { type: String, trim: true, maxlength: 60 },
    headline: { type: String, trim: true, maxlength: 200 },
    addressLine1: { type: String, trim: true, maxlength: 200 },
    addressLine2: { type: String, trim: true, maxlength: 200 },
    city: { type: String, trim: true, maxlength: 120 },
    state: { type: String, trim: true, maxlength: 120 },
    postalCode: { type: String, trim: true, maxlength: 30 },
    country: { type: String, trim: true, maxlength: 120 },
    currentLocation: { type: String, trim: true, maxlength: 120 },
    preferredLocations: { type: [String], default: [] },
    yearsOfExperience: { type: Number, min: 0, max: 80 },
    specialization: { type: String, trim: true, maxlength: 120 },
    workAuthorization: { type: String, enum: YES_NO_BLANK, default: "" },
    needsSponsorship: { type: String, enum: YES_NO_BLANK, default: "" },
    willingToRelocate: { type: String, enum: YES_NO_BLANK, default: "" },
    currentFixedInr: { type: Number, min: 0 },
    currentFixedLpa: { type: Number, min: 0 },
    currentVariableInr: { type: Number, min: 0 },
    currentVariableLpa: { type: Number, min: 0 },
    expectedLpa: { type: Number, min: 0 },
    currentSalary: { type: salarySchema },
    expectedSalary: { type: salarySchema },
    noticePeriod: { type: String, trim: true, maxlength: 80 },
    availableStart: { type: String, trim: true, maxlength: 20 },
    summary: { type: String, maxlength: 4_000 },
    defaultCoverLetter: { type: String, maxlength: 10_000 },
    employmentPreferences: {
      type: employmentPreferencesSchema,
      default: () => ({}),
    },
    skills: { type: [String], default: [] },
    technologies: { type: [String], default: [] },
    education: { type: [educationSchema], default: [] },
    workExperience: { type: [experienceSchema], default: [] },
    customAnswers: { type: [customAnswerSchema], default: [] },
    portfolioUrl: {
      type: String,
      trim: true,
      validate: { validator: isHttpUrl, message: "Portfolio URL must be http(s)." },
    },
    githubUrl: {
      type: String,
      trim: true,
      validate: { validator: isHttpUrl, message: "GitHub URL must be http(s)." },
    },
    linkedinUrl: {
      type: String,
      trim: true,
      validate: { validator: isHttpUrl, message: "LinkedIn URL must be http(s)." },
    },
    websiteUrl: {
      type: String,
      trim: true,
      validate: { validator: isHttpUrl, message: "Website URL must be http(s)." },
    },
  },
  { timestamps: true, collection: "candidate_profiles" },
);

candidateProfileSchema.index({ user: 1 }, { unique: true });
candidateProfileSchema.index({ skills: 1 });

export const CandidateProfile = registerModel<ICandidateProfile>(
  "CandidateProfile",
  candidateProfileSchema,
);
