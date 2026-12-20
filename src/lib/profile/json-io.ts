export const INR_PER_LPA = 100_000;

export interface ProfileExperienceForm {
  company: string;
  title: string;
  startDate: string;
  endDate: string;
  current: boolean;
  summary: string;
}

export interface ProfileEducationForm {
  institution: string;
  degree: string;
  field: string;
  startYear: string;
  endYear: string;
}

export interface ProfileCustomAnswerForm {
  question: string;
  answer: string;
}

export interface ProfileFormState {
  name: string;
  firstName: string;
  middleName: string;
  lastName: string;
  preferredName: string;
  fatherName: string;
  motherName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  pronouns: string;
  gender: string;
  headline: string;
  specialization: string;
  skills: string;
  technologies: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  websiteUrl: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  currentLocation: string;
  preferredLocations: string;
  workAuthorization: "" | "Yes" | "No";
  needsSponsorship: "" | "Yes" | "No";
  willingToRelocate: "" | "Yes" | "No";
  yearsOfExperience: string;
  currentFixedInr: string;
  currentFixedLpa: string;
  currentVariableInr: string;
  currentVariableLpa: string;
  expectedLpa: string;
  noticePeriod: string;
  availableStart: string;
  summary: string;
  defaultCoverLetter: string;
  workExperience: ProfileExperienceForm[];
  education: ProfileEducationForm[];
  customAnswers: ProfileCustomAnswerForm[];
}

export function emptyProfileForm(): ProfileFormState {
  return {
    name: "",
    firstName: "",
    middleName: "",
    lastName: "",
    preferredName: "",
    fatherName: "",
    motherName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    pronouns: "",
    gender: "",
    headline: "",
    specialization: "",
    skills: "",
    technologies: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
    websiteUrl: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    currentLocation: "",
    preferredLocations: "",
    workAuthorization: "",
    needsSponsorship: "",
    willingToRelocate: "",
    yearsOfExperience: "",
    currentFixedInr: "",
    currentFixedLpa: "",
    currentVariableInr: "",
    currentVariableLpa: "",
    expectedLpa: "",
    noticePeriod: "",
    availableStart: "",
    summary: "",
    defaultCoverLetter: "",
    workExperience: [],
    education: [],
    customAnswers: [],
  };
}

export function inrToLpaString(raw: string): string {
  const value = Number(raw);
  if (!raw.trim() || !Number.isFinite(value) || value < 0) return "";
  return String(Math.round((value / INR_PER_LPA) * 100) / 100);
}

export function lpaToInrString(raw: string): string {
  const value = Number(raw);
  if (!raw.trim() || !Number.isFinite(value) || value < 0) return "";
  return String(Math.round(value * INR_PER_LPA));
}

export function formatSalarySummary(form: Pick<ProfileFormState, "currentFixedInr" | "currentVariableInr">): string {
  const fixed = Number(form.currentFixedInr) || 0;
  const variable = Number(form.currentVariableInr) || 0;
  const total = fixed + variable;
  if (total <= 0) return "Current total appears when fixed or variable has an amount.";
  const lpa = Math.round((total / INR_PER_LPA) * 100) / 100;
  return `Current total: ₹ ${total.toLocaleString("en-IN")} / year (${lpa} LPA)`;
}

function asYesNo(value: unknown): "" | "Yes" | "No" {
  if (value === "Yes" || value === "No") return value;
  return "";
}

function str(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

export function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function exportProfileJson(form: ProfileFormState): Record<string, unknown> {
  return {
    firstName: form.firstName,
    middleName: form.middleName,
    lastName: form.lastName,
    preferredName: form.preferredName,
    name: form.name || [form.firstName, form.lastName].filter(Boolean).join(" ").trim(),
    email: form.email,
    phone: form.phone,
    fatherName: form.fatherName,
    motherName: form.motherName,
    dateOfBirth: form.dateOfBirth,
    pronouns: form.pronouns,
    gender: form.gender,
    headline: form.headline,
    specialization: form.specialization,
    skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
    technologies: form.technologies.split(",").map((s) => s.trim()).filter(Boolean),
    linkedin: form.linkedinUrl,
    github: form.githubUrl,
    portfolio: form.portfolioUrl,
    website: form.websiteUrl,
    addressLine1: form.addressLine1,
    addressLine2: form.addressLine2,
    city: form.city,
    state: form.state,
    postalCode: form.postalCode,
    country: form.country,
    currentLocation: form.currentLocation,
    preferredLocation: form.preferredLocations,
    workAuthorization: form.workAuthorization,
    needsSponsorship: form.needsSponsorship,
    willingToRelocate: form.willingToRelocate,
    yearsExperience: form.yearsOfExperience,
    currentFixedInr: form.currentFixedInr,
    currentFixedLpa: form.currentFixedLpa,
    currentVariableInr: form.currentVariableInr,
    currentVariableLpa: form.currentVariableLpa,
    expectedLpa: form.expectedLpa,
    noticePeriod: form.noticePeriod,
    availableStart: form.availableStart,
    summary: form.summary,
    coverLetter: form.defaultCoverLetter,
    workExperience: form.workExperience,
    education: form.education,
    customAnswers: form.customAnswers,
  };
}

export function importProfileJson(raw: unknown): ProfileFormState {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid JSON file.");
  }
  const data = raw as Record<string, unknown>;
  const base = emptyProfileForm();

  const rawName = str(data.name);
  const split = splitName(rawName);
  const firstName = str(data.firstName) || split.firstName;
  const lastName = str(data.lastName) || split.lastName;
  const name = rawName || [firstName, lastName].filter(Boolean).join(" ").trim();

  const fixedInr = str(data.currentFixedInr) || lpaToInrString(str(data.currentFixedLpa));
  const fixedLpa = str(data.currentFixedLpa) || inrToLpaString(fixedInr);
  const variableInr = str(data.currentVariableInr) || lpaToInrString(str(data.currentVariableLpa));
  const variableLpa = str(data.currentVariableLpa) || inrToLpaString(variableInr);

  const workList = Array.isArray(data.workExperience)
    ? data.workExperience
    : Array.isArray(data.work)
      ? data.work
      : [];

  const eduList = Array.isArray(data.education) ? data.education : [];
  const customList = Array.isArray(data.customAnswers) ? data.customAnswers : [];

  const preferredLoc = Array.isArray(data.preferredLocations)
    ? data.preferredLocations.map((v) => str(v)).filter(Boolean).join(", ")
    : str(data.preferredLocations ?? data.preferredLocation);

  const skillsVal = Array.isArray(data.skills)
    ? data.skills.map((v) => str(v)).filter(Boolean).join(", ")
    : str(data.skills);

  const techVal = Array.isArray(data.technologies)
    ? data.technologies.map((v) => str(v)).filter(Boolean).join(", ")
    : str(data.technologies);

  return {
    ...base,
    name,
    firstName,
    middleName: str(data.middleName),
    lastName,
    preferredName: str(data.preferredName),
    fatherName: str(data.fatherName),
    motherName: str(data.motherName),
    email: str(data.email),
    phone: str(data.phone),
    dateOfBirth: str(data.dateOfBirth),
    pronouns: str(data.pronouns),
    gender: str(data.gender),
    headline: str(data.headline),
    specialization: str(data.specialization),
    skills: skillsVal,
    technologies: techVal,
    linkedinUrl: str(data.linkedinUrl ?? data.linkedin),
    githubUrl: str(data.githubUrl ?? data.github),
    portfolioUrl: str(data.portfolioUrl ?? data.portfolio),
    websiteUrl: str(data.websiteUrl ?? data.website),
    addressLine1: str(data.addressLine1),
    addressLine2: str(data.addressLine2),
    city: str(data.city),
    state: str(data.state),
    postalCode: str(data.postalCode),
    country: str(data.country),
    currentLocation: str(data.currentLocation),
    preferredLocations: preferredLoc,
    workAuthorization: asYesNo(data.workAuthorization),
    needsSponsorship: asYesNo(data.needsSponsorship),
    willingToRelocate: asYesNo(data.willingToRelocate),
    yearsOfExperience: str(data.yearsOfExperience ?? data.yearsExperience),
    currentFixedInr: fixedInr,
    currentFixedLpa: fixedLpa,
    currentVariableInr: variableInr,
    currentVariableLpa: variableLpa,
    expectedLpa: str(data.expectedLpa),
    noticePeriod: str(data.noticePeriod),
    availableStart: str(data.availableStart),
    summary: str(data.summary),
    defaultCoverLetter: str(data.defaultCoverLetter ?? data.coverLetter),
    workExperience: workList.map((entry) => {
      const row = (entry ?? {}) as Record<string, unknown>;
      return {
        company: str(row.company),
        title: str(row.title),
        startDate: str(row.startDate).slice(0, 10),
        endDate: str(row.endDate).slice(0, 10),
        current: Boolean(row.current),
        summary: str(row.summary),
      };
    }),
    education: eduList.map((entry) => {
      const row = (entry ?? {}) as Record<string, unknown>;
      return {
        institution: str(row.institution ?? row.school),
        degree: str(row.degree),
        field: str(row.field ?? row.major),
        startYear: str(row.startYear),
        endYear: str(row.endYear),
      };
    }),
    customAnswers: customList.map((entry) => {
      const row = (entry ?? {}) as Record<string, unknown>;
      return {
        question: str(row.question),
        answer: str(row.answer),
      };
    }),
  };
}
