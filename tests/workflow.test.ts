import { describe, expect, it } from "vitest";
import { assertSubmissionAllowed, planFields } from "../src/lib/browser/map-fields";
import { parseJobJson, parseRss } from "../src/lib/jobs/rss";
import {
  exportProfileJson,
  formatSalarySummary,
  importProfileJson,
  inrToLpaString,
  lpaToInrString,
} from "../src/lib/profile/json-io";
import {
  diffLines,
  extractJdMatches,
  extractLatexSections,
  latexToPlainText,
  STARTER_LATEX_TEMPLATE,
  textToStarterLatex,
  validateLatexDocument,
} from "../src/lib/resume/latex";
import { latexTailorSchema } from "../src/lib/validators/ai-output";

describe("RSS and JSON feeds", () => {
  it("reads titles, companies, and links from RSS items", () => {
    const jobs = parseRss(`
      <rss><channel>
        <item>
          <title><![CDATA[Frontend Engineer]]></title>
          <link>https://example.com/jobs/1</link>
          <author>Northwind</author>
          <description>React &amp; TypeScript</description>
        </item>
        <item><description>Missing title is skipped</description></item>
      </channel></rss>
    `, "Board");

    expect(jobs).toEqual([
      {
        title: "Frontend Engineer",
        company: "Northwind",
        description: "React & TypeScript",
        applicationUrl: "https://example.com/jobs/1",
      },
    ]);
  });

  it("reads a jobs array or a top-level JSON array", () => {
    expect(parseJobJson({
      jobs: [{ title: "SDE", company: "Acme", url: "https://example.com/a", location: "Remote" }],
    }, "API")).toEqual([
      {
        title: "SDE",
        company: "Acme",
        description: "",
        location: "Remote",
        applicationUrl: "https://example.com/a",
      },
    ]);
    expect(parseJobJson([{ company: "Acme" }], "API")).toEqual([]);
    expect(parseJobJson([{ position: "Intern" }], "API")[0]).toMatchObject({
      title: "Intern",
      company: "API",
    });
  });
});

describe("application form mapping", () => {
  it("maps profile values and leaves password and unknown fields blank", () => {
    const plan = planFields(
      [
        { label: "Email address", name: "email", type: "email" },
        { label: "Password", name: "password", type: "password" },
        { label: "Why you?", name: "why", type: "textarea" },
        { label: "Years with Webflow", name: "webflow", type: "text" },
      ],
      {
        email: "ada@example.com",
        screeningAnswers: [{ question: "Why you?", answer: "I build React products." }],
      },
    );

    expect(plan[0]).toMatchObject({ value: "ada@example.com", reason: "Email" });
    expect(plan[1]).toMatchObject({ value: null, reason: "Left blank on purpose" });
    expect(plan[2]).toMatchObject({ value: "I build React products.", reason: "Saved screening answer" });
    expect(plan[3]?.value).toBeNull();
  });

  it("blocks submit without approval, with a captcha, or with a password field", () => {
    expect(() => assertSubmissionAllowed({ approved: false, captcha: false, passwordFields: 0 })).toThrow(/approve/);
    expect(() => assertSubmissionAllowed({ approved: true, captcha: true, passwordFields: 0 })).toThrow(/CAPTCHA/);
    expect(() => assertSubmissionAllowed({ approved: true, captcha: false, passwordFields: 1 })).toThrow(/Password/);
    expect(() => assertSubmissionAllowed({ approved: true, captcha: false, passwordFields: 0 })).not.toThrow();
  });

  it("maps extended contact, address, compensation, optional, and custom answer fields", () => {
    const plan = planFields(
      [
        { label: "First name", name: "first_name", type: "text" },
        { label: "Last name", name: "last_name", type: "text" },
        { label: "Father's name", name: "father_name", type: "text" },
        { label: "Website", name: "website", type: "url" },
        { label: "Postal code", name: "zip", type: "text" },
        { label: "Are you authorized to work?", name: "work_auth", type: "select" },
        { label: "Need visa sponsorship?", name: "visa", type: "select" },
        { label: "Notice period", name: "notice", type: "text" },
        { label: "Expected salary (LPA)", name: "expected_ctc", type: "text" },
        { label: "How did you hear about this role?", name: "source", type: "text" },
      ],
      {
        firstName: "Ankit",
        lastName: "Kaushal",
        fatherName: "Rajesh Kaushal",
        website: "https://ankitkaushal.in",
        postalCode: "560001",
        workAuthorization: "Yes",
        needsSponsorship: "No",
        noticePeriod: "2 weeks",
        expectedLpa: "18",
        customAnswers: [
          { question: "How did you hear about this role?", answer: "LinkedIn" },
        ],
      },
    );

    expect(plan.map((item) => item.value)).toEqual([
      "Ankit",
      "Kaushal",
      "Rajesh Kaushal",
      "https://ankitkaushal.in",
      "560001",
      "Yes",
      "No",
      "2 weeks",
      "18",
      "LinkedIn",
    ]);
  });
});

describe("profile JSON and INR/LPA conversion", () => {
  it("converts between INR and LPA and summarizes total compensation", () => {
    expect(inrToLpaString("1000000")).toBe("10");
    expect(lpaToInrString("12.5")).toBe("1250000");
    expect(
      formatSalarySummary({ currentFixedInr: "1000000", currentVariableInr: "200000" }),
    ).toContain("12 LPA");
    expect(formatSalarySummary({ currentFixedInr: "", currentVariableInr: "" })).toContain(
      "Current total appears",
    );
  });

  it("imports JobFill JSON format and round-trips through exportProfileJson", () => {
    const imported = importProfileJson({
      firstName: "Ankit",
      lastName: "Kaushal",
      email: "ankit@example.com",
      fatherName: "Father",
      motherName: "Mother",
      website: "https://ankitkaushal.in",
      addressLine1: "12 MG Road",
      city: "Bengaluru",
      state: "KA",
      postalCode: "560001",
      country: "India",
      preferredLocation: "Bengaluru, Hyderabad",
      yearsExperience: "4",
      currentFixedLpa: "10",
      currentVariableLpa: "2",
      expectedLpa: "15",
      workAuthorization: "Yes",
      needsSponsorship: "No",
      willingToRelocate: "Yes",
      noticePeriod: "30 days",
      availableStart: "2026-01-15",
      middleName: "Kumar",
      preferredName: "Ankit",
      dateOfBirth: "2000-05-10",
      pronouns: "he/him",
      gender: "Male",
      headline: "Frontend Engineer",
      work: [{ company: "Rizzle", title: "Frontend Engineer", startDate: "2024-10-01", current: true }],
      education: [{ institution: "IIIT Kalyani", degree: "B.Tech", field: "CSE", startYear: "2018", endYear: "2022" }],
      customAnswers: [{ question: "Why us?", answer: "Strong fit" }],
    });

    expect(imported.currentFixedInr).toBe("1000000");
    expect(imported.currentVariableInr).toBe("200000");
    expect(imported.workExperience[0]?.company).toBe("Rizzle");
    expect(imported.education[0]?.institution).toBe("IIIT Kalyani");

    const exported = exportProfileJson(imported);
    expect(exported.firstName).toBe("Ankit");
    expect(exported.website).toBe("https://ankitkaushal.in");
    expect(exported.customAnswers).toEqual([{ question: "Why us?", answer: "Strong fit" }]);
  });
});

describe("LaTeX resume helpers", () => {
  it("extracts readable text and sections from LaTeX", () => {
    const plain = latexToPlainText(STARTER_LATEX_TEMPLATE);
    expect(plain).toContain("Your Name");
    expect(plain).toContain("TypeScript, JavaScript");
    expect(plain).toContain("• Built and maintained core customer workflows");
    expect(plain).not.toContain("\\documentclass");

    const sections = extractLatexSections(STARTER_LATEX_TEMPLATE);
    expect(sections.map((s) => s.title)).toEqual(
      expect.arrayContaining(["Summary", "Skills", "Experience", "Education"]),
    );
  });

  it("matches JD keywords against LaTeX and diffs edits", () => {
    const jd = "Looking for an engineer skilled in React, TypeScript, GraphQL, and Playwright.";
    const analysis = extractJdMatches(STARTER_LATEX_TEMPLATE, jd);
    expect(analysis.matched).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(analysis.missing).toEqual(expect.arrayContaining(["GraphQL", "Playwright"]));

    const diff = diffLines("line 1\nold bullet", "line 1\nnew bullet");
    expect(diff).toEqual([
      { type: "same", line: "line 1" },
      { type: "remove", line: "old bullet" },
      { type: "add", line: "new bullet" },
    ]);

    expect(() => validateLatexDocument("")).toThrow(/empty/);
    expect(() => validateLatexDocument("\\begin{document}\nhello")).toThrow(/end\{document\}/);
    expect(() => validateLatexDocument(STARTER_LATEX_TEMPLATE)).not.toThrow();

    const converted = textToStarterLatex("Ankit & Co", "Experience\n• Built React & Next.js 100% faster\nProject Title\n[Live]");
    expect(converted).toContain("\\section*{Experience}");
    expect(converted).toContain("\\item Built React \\& Next.js 100\\% faster");
    expect(converted).toContain("{}[Live]\\\\");

    expect(() =>
      latexTailorSchema.parse({
        updatedLatex: STARTER_LATEX_TEMPLATE,
        addedSkills: ["GraphQL"],
        removedSkills: ["Docker"],
        modifiedPoints: [
          {
            section: "Skills",
            action: "added",
            after: "GraphQL",
            reason: "Listed in JD",
          },
        ],
        summary: "Added GraphQL and trimmed Docker.",
      }),
    ).not.toThrow();
  });
});
