export interface DetectedField {
  label: string;
  name: string;
  type: string;
}

export interface ProfileAnswers {
  name?: string;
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
  location?: string;
  preferredLocation?: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
  website?: string;
  workAuthorization?: string;
  needsSponsorship?: string;
  willingToRelocate?: string;
  yearsExperience?: string;
  currentFixedInr?: string;
  currentFixedLpa?: string;
  currentVariableInr?: string;
  currentVariableLpa?: string;
  currentTotalInr?: string;
  currentTotalLpa?: string;
  expectedLpa?: string;
  noticePeriod?: string;
  availableStart?: string;
  summary?: string;
  coverLetter?: string;
  screeningAnswers?: Array<{ question: string; answer: string }>;
  customAnswers?: Array<{ question: string; answer: string }>;
}

export interface FieldPlan {
  label: string;
  name: string;
  type: string;
  value: string | null;
  reason: string;
}

const RULES: Array<{ keys: string[]; pick: keyof ProfileAnswers; reason: string }> = [
  { keys: ["e-mail", "email"], pick: "email", reason: "Email" },
  { keys: ["phone", "mobile", "tel", "contact number"], pick: "phone", reason: "Phone" },
  { keys: ["linkedin"], pick: "linkedin", reason: "LinkedIn" },
  { keys: ["github"], pick: "github", reason: "GitHub" },
  { keys: ["portfolio"], pick: "portfolio", reason: "Portfolio" },
  { keys: ["website", "personal site", "blog", "url"], pick: "website", reason: "Website" },
  { keys: ["father"], pick: "fatherName", reason: "Father's name" },
  { keys: ["mother"], pick: "motherName", reason: "Mother's name" },
  { keys: ["first name", "given name", "fname", "first_name"], pick: "firstName", reason: "First name" },
  { keys: ["middle name", "middle_name"], pick: "middleName", reason: "Middle name" },
  { keys: ["last name", "family name", "surname", "lname", "last_name"], pick: "lastName", reason: "Last name" },
  { keys: ["preferred name", "nickname"], pick: "preferredName", reason: "Preferred name" },
  { keys: ["full name", "your name", "candidate name", "name"], pick: "name", reason: "Name" },
  { keys: ["date of birth", "dob", "birth date", "birthday"], pick: "dateOfBirth", reason: "Date of birth" },
  { keys: ["pronoun"], pick: "pronouns", reason: "Pronouns" },
  { keys: ["gender"], pick: "gender", reason: "Gender" },
  { keys: ["headline", "current title", "professional title"], pick: "headline", reason: "Headline" },
  { keys: ["street", "address line 1", "address1", "street address"], pick: "addressLine1", reason: "Street address" },
  { keys: ["apartment", "suite", "address line 2", "address2"], pick: "addressLine2", reason: "Address line 2" },
  { keys: ["postal", "zip", "pincode", "pin code"], pick: "postalCode", reason: "Postal code" },
  { keys: ["state", "province", "region"], pick: "state", reason: "State" },
  { keys: ["country"], pick: "country", reason: "Country" },
  { keys: ["preferred location"], pick: "preferredLocation", reason: "Preferred location" },
  { keys: ["city"], pick: "city", reason: "City" },
  { keys: ["location", "current place"], pick: "location", reason: "Location" },
  { keys: ["authorized to work", "work authorization", "legally authorized"], pick: "workAuthorization", reason: "Work authorization" },
  { keys: ["sponsorship", "visa"], pick: "needsSponsorship", reason: "Visa sponsorship" },
  { keys: ["relocate", "relocation"], pick: "willingToRelocate", reason: "Willing to relocate" },
  { keys: ["years of experience", "total experience", "work experience"], pick: "yearsExperience", reason: "Years of experience" },
  { keys: ["expected salary", "expected ctc", "expected compensation", "expected lpa"], pick: "expectedLpa", reason: "Expected salary" },
  { keys: ["current fixed", "fixed ctc"], pick: "currentFixedLpa", reason: "Current fixed" },
  { keys: ["current variable", "variable ctc"], pick: "currentVariableLpa", reason: "Current variable" },
  { keys: ["current ctc", "current salary", "current compensation"], pick: "currentTotalLpa", reason: "Current compensation" },
  { keys: ["notice period"], pick: "noticePeriod", reason: "Notice period" },
  { keys: ["available to start", "start date", "earliest start", "join date"], pick: "availableStart", reason: "Available to start" },
  { keys: ["cover"], pick: "coverLetter", reason: "Cover letter" },
  { keys: ["summary", "about yourself", "bio"], pick: "summary", reason: "Summary" },
];

function haystack(field: DetectedField): string {
  return `${field.label} ${field.name}`.toLowerCase().trim();
}

function matchCustomQuestion(
  text: string,
  items?: Array<{ question: string; answer: string }>,
): { answer: string } | undefined {
  if (!items || !text) return undefined;
  return items.find((item) => {
    const question = item.question.toLowerCase().trim();
    if (!question || !item.answer?.trim()) return false;
    return question.includes(text) || text.includes(question.slice(0, 40));
  });
}

export function planFields(fields: DetectedField[], answers: ProfileAnswers): FieldPlan[] {
  const fullName = answers.name?.trim() || [answers.firstName, answers.lastName].filter(Boolean).join(" ").trim();
  const resolvedAnswers: ProfileAnswers = {
    ...answers,
    name: fullName || undefined,
    firstName: answers.firstName?.trim() || fullName.split(/\s+/)[0] || undefined,
    lastName: answers.lastName?.trim() || fullName.split(/\s+/).slice(1).join(" ") || undefined,
    website: answers.website?.trim() || answers.portfolio?.trim() || undefined,
    city: answers.city?.trim() || answers.location?.trim() || undefined,
    location: answers.location?.trim() || answers.city?.trim() || undefined,
  };

  return fields.map((field) => {
    if (field.type === "password" || field.type === "hidden") {
      return { ...field, value: null, reason: "Left blank on purpose" };
    }
    if (field.type === "file") {
      return { ...field, value: null, reason: "Resume file is attached on an approved submit" };
    }

    const text = haystack(field);
    const custom = matchCustomQuestion(text, resolvedAnswers.customAnswers);
    if (custom) {
      return { ...field, value: custom.answer, reason: "Custom answer" };
    }

    const screening = matchCustomQuestion(text, resolvedAnswers.screeningAnswers);
    if (field.type === "textarea" && screening) {
      return { ...field, value: screening.answer, reason: "Saved screening answer" };
    }

    const rule = RULES.find((item) => item.keys.some((key) => text.includes(key)));
    const value = rule ? resolvedAnswers[rule.pick] : undefined;
    if (typeof value === "string" && value.trim()) {
      return { ...field, value, reason: rule?.reason ?? "Profile" };
    }
    return { ...field, value: null, reason: "No matching profile value" };
  });
}

export function assertSubmissionAllowed(input: {
  approved: boolean;
  captcha: boolean;
  passwordFields: number;
}): void {
  if (!input.approved) {
    throw new Error("Submission stays blocked until you approve the preview.");
  }
  if (input.captcha) {
    throw new Error("This page includes a CAPTCHA. Complete that yourself, then confirm the result.");
  }
  if (input.passwordFields > 0) {
    throw new Error("Password fields are never filled or stored.");
  }
}
