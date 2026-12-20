import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/mongodb/connection";
import { CandidateProfile, YES_NO_BLANK } from "@/models/candidate-profile";
import { UserPreference } from "@/models/user-preference";
import type { CandidateFacts } from "@/services/ai/candidate";

const INR_PER_LPA = 100_000;

function dateValue(value: unknown): Date | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function optionalText(value: unknown): string | undefined {
  const text = String(value ?? "").trim();
  return text || undefined;
}

function optionalNumber(value: unknown): number | undefined {
  if (value === "" || value == null) return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function yesNo(value: unknown): (typeof YES_NO_BLANK)[number] {
  const text = String(value ?? "").trim();
  if (text === "Yes" || text === "No") return text;
  return "";
}

function textList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") return value.split(",").map((item) => item.trim()).filter(Boolean);
  return [];
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveCompPair(inrRaw: unknown, lpaRaw: unknown): { inr?: number; lpa?: number } {
  const inr = optionalNumber(inrRaw);
  const lpa = optionalNumber(lpaRaw);
  if (inr !== undefined && lpa !== undefined) return { inr, lpa };
  if (inr !== undefined) return { inr, lpa: roundTwo(inr / INR_PER_LPA) };
  if (lpa !== undefined) return { inr: Math.round(lpa * INR_PER_LPA), lpa };
  return { inr: undefined, lpa: undefined };
}

export async function getProfile(userId: Types.ObjectId) {
  await connectDB();
  const profile = await CandidateProfile.findOne({ user: userId }).lean();
  const preference = await UserPreference.findOne({ user: userId }).lean();
  return { profile, preference };
}

export async function profileFacts(userId: Types.ObjectId): Promise<CandidateFacts> {
  const { profile } = await getProfile(userId);
  if (!profile) throw new Error("Add your profile before using AI.");
  return {
    name: profile.name,
    specialization: profile.specialization,
    headline: profile.headline,
    summary: profile.summary,
    yearsOfExperience: profile.yearsOfExperience,
    noticePeriod: profile.noticePeriod,
    workAuthorization: profile.workAuthorization || undefined,
    needsSponsorship: profile.needsSponsorship || undefined,
    willingToRelocate: profile.willingToRelocate || undefined,
    location: profile.currentLocation || profile.city,
    preferredLocations: profile.preferredLocations,
    skills: profile.skills,
    education: profile.education?.map((item) => ({
      institution: item.institution,
      degree: item.degree,
      field: item.field,
    })),
    workExperience: (profile.workExperience ?? []).map((item) => ({
      company: item.company,
      title: item.title,
      startDate: item.startDate ? new Date(item.startDate).toISOString().slice(0, 10) : undefined,
      endDate: item.endDate ? new Date(item.endDate).toISOString().slice(0, 10) : undefined,
      summary: item.summary,
    })),
  };
}

export async function updateProfile(userId: Types.ObjectId, input: Record<string, unknown>) {
  await connectDB();
  const firstName = optionalText(input.firstName);
  const middleName = optionalText(input.middleName);
  const lastName = optionalText(input.lastName);
  const combinedName = [firstName, lastName].filter(Boolean).join(" ").trim();
  const name = optionalText(input.name) ?? combinedName;
  if (!name) throw new Error("Name is required.");

  const experience = Array.isArray(input.workExperience) ? input.workExperience : [];
  const education = Array.isArray(input.education) ? input.education : [];
  const customAnswers = Array.isArray(input.customAnswers) ? input.customAnswers : [];

  const fixed = resolveCompPair(input.currentFixedInr, input.currentFixedLpa);
  const variable = resolveCompPair(input.currentVariableInr, input.currentVariableLpa);
  const expectedLpa = optionalNumber(input.expectedLpa);
  const totalCurrentInr = (fixed.inr ?? 0) + (variable.inr ?? 0);

  const profile = await CandidateProfile.findOneAndUpdate(
    { user: userId },
    {
      $set: {
        user: userId,
        name,
        firstName,
        middleName,
        lastName,
        preferredName: optionalText(input.preferredName),
        fatherName: optionalText(input.fatherName),
        motherName: optionalText(input.motherName),
        email: optionalText(input.email)?.toLowerCase(),
        phone: optionalText(input.phone),
        dateOfBirth: optionalText(input.dateOfBirth),
        pronouns: optionalText(input.pronouns),
        gender: optionalText(input.gender),
        headline: optionalText(input.headline),
        addressLine1: optionalText(input.addressLine1),
        addressLine2: optionalText(input.addressLine2),
        city: optionalText(input.city),
        state: optionalText(input.state),
        postalCode: optionalText(input.postalCode),
        country: optionalText(input.country),
        currentLocation: optionalText(input.currentLocation),
        preferredLocations: textList(input.preferredLocations),
        yearsOfExperience: optionalNumber(input.yearsOfExperience),
        specialization: optionalText(input.specialization),
        workAuthorization: yesNo(input.workAuthorization),
        needsSponsorship: yesNo(input.needsSponsorship),
        willingToRelocate: yesNo(input.willingToRelocate),
        currentFixedInr: fixed.inr,
        currentFixedLpa: fixed.lpa,
        currentVariableInr: variable.inr,
        currentVariableLpa: variable.lpa,
        expectedLpa,
        currentSalary: totalCurrentInr > 0
          ? { min: fixed.inr ?? totalCurrentInr, max: totalCurrentInr, currency: "INR", period: "year" as const }
          : undefined,
        expectedSalary: expectedLpa !== undefined
          ? { min: Math.round(expectedLpa * INR_PER_LPA), max: Math.round(expectedLpa * INR_PER_LPA), currency: "INR", period: "year" as const }
          : undefined,
        noticePeriod: optionalText(input.noticePeriod),
        availableStart: optionalText(input.availableStart),
        summary: optionalText(input.summary),
        defaultCoverLetter: optionalText(input.defaultCoverLetter ?? input.coverLetter),
        skills: textList(input.skills),
        technologies: textList(input.technologies),
        portfolioUrl: optionalText(input.portfolioUrl),
        githubUrl: optionalText(input.githubUrl),
        linkedinUrl: optionalText(input.linkedinUrl),
        websiteUrl: optionalText(input.websiteUrl),
        workExperience: experience.map((item) => {
          const row = item as Record<string, unknown>;
          return {
            company: String(row.company ?? "").trim(),
            title: String(row.title ?? "").trim(),
            startDate: dateValue(row.startDate),
            endDate: dateValue(row.endDate),
            current: Boolean(row.current),
            summary: String(row.summary ?? "").trim() || undefined,
          };
        }).filter((item) => item.company && item.title),
        education: education.map((item) => {
          const row = item as Record<string, unknown>;
          return {
            institution: String(row.institution ?? "").trim(),
            degree: String(row.degree ?? "").trim(),
            field: String(row.field ?? "").trim() || undefined,
            startYear: row.startYear ? Number(row.startYear) : undefined,
            endYear: row.endYear ? Number(row.endYear) : undefined,
          };
        }).filter((item) => item.institution && item.degree),
        customAnswers: customAnswers.map((item) => {
          const row = item as Record<string, unknown>;
          return {
            question: String(row.question ?? "").trim(),
            answer: String(row.answer ?? "").trim(),
          };
        }).filter((item) => item.question),
      },
    },
    { new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true },
  );
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return profile;
}

export async function clearProfile(userId: Types.ObjectId) {
  await connectDB();
  await CandidateProfile.deleteOne({ user: userId });
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return { cleared: true };
}

export async function updatePreferences(userId: Types.ObjectId, input: Record<string, unknown>) {
  await connectDB();
  const patch: Record<string, unknown> = { user: userId };

  if ("jobTitles" in input) patch.jobTitles = textList(input.jobTitles);
  if ("preferredLocations" in input) patch.preferredLocations = textList(input.preferredLocations);
  if ("workModes" in input) patch.workModes = textList(input.workModes);
  if ("employmentTypes" in input) patch.employmentTypes = textList(input.employmentTypes);
  if ("experienceMin" in input) {
    patch.experienceMin = input.experienceMin === "" || input.experienceMin == null ? undefined : Number(input.experienceMin);
  }
  if ("experienceMax" in input) {
    patch.experienceMax = input.experienceMax === "" || input.experienceMax == null ? undefined : Number(input.experienceMax);
  }
  if ("matchThreshold" in input) {
    const threshold = Number(input.matchThreshold);
    patch.matchThreshold = Number.isFinite(threshold) ? Math.min(100, Math.max(0, threshold)) : 70;
  }

  if ("headless" in input) patch["browserAutomation.headless"] = input.headless !== false;
  if ("automationEnabled" in input) patch["browserAutomation.enabled"] = Boolean(input.automationEnabled);
  if ("autoFill" in input) patch["browserAutomation.autoFill"] = Boolean(input.autoFill);
  if ("headless" in input || "automationEnabled" in input || "autoFill" in input) {
    patch["browserAutomation.requireApproval"] = true;
  }

  const preference = await UserPreference.findOneAndUpdate(
    { user: userId },
    { $set: patch },
    { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
  revalidatePath("/settings");
  return preference;
}
