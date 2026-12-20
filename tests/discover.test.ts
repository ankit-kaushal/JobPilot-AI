import { describe, expect, it } from "vitest";
import { isTargetRole, normalizeFeed, plainText } from "../src/lib/jobs/public-feeds";
import { scoreAgainstProfile } from "../src/services/matching/rules-match";

describe("public job feeds", () => {
  it("turns feed records into plain listings and drops unrelated titles", () => {
    const jobs = normalizeFeed("Remotive", {
      jobs: [
        {
          id: 7,
          title: "Senior Frontend Engineer",
          company_name: "Northwind",
          description: "<p>React &amp; TypeScript</p>",
          url: "https://remotive.com/remote-jobs/7",
          candidate_required_location: "Worldwide",
          tags: ["react"],
          job_type: "full_time",
          publication_date: "2026-11-01T00:00:00Z",
        },
        {
          id: 8,
          title: "Customer Service Advocate",
          company_name: "Northwind",
          description: "<p>Phones</p>",
          url: "https://remotive.com/remote-jobs/8",
        },
      ],
    });

    expect(plainText(jobs[0]?.description ?? "")).toBe("React & TypeScript");
    expect(jobs[0]).toMatchObject({
      title: "Senior Frontend Engineer",
      company: "Northwind",
      workMode: "remote",
      applicationUrl: "https://remotive.com/remote-jobs/7",
    });
    expect(isTargetRole({ title: jobs[0]?.title ?? "", tags: jobs[0]?.tags })).toBe(true);
    expect(isTargetRole({ title: "Remote Office Assistant", tags: ["react", "javascript"] })).toBe(false);
    expect(isTargetRole({ title: "Customer Service Advocate" })).toBe(false);
    expect(isTargetRole({ title: "Engineering Intern, React" })).toBe(false);
  });

  it("reads Remote OK positions and ignores the legal notice", () => {
    const jobs = normalizeFeed("Remote OK", [
      { legal: "Please link back." },
      {
        id: "42",
        position: "React Developer",
        company: "Acme",
        tags: ["react", "dev"],
        apply_url: "https://remoteok.com/jobs/42",
        description: "<p>Next.js</p>",
      },
    ]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ title: "React Developer", company: "Acme" });
  });
});

describe("profile overlap", () => {
  it("scores a React role from skills that are actually on the profile", () => {
    const score = scoreAgainstProfile({
      skills: ["TypeScript", "React", "Next.js", "Webflow"],
      yearsOfExperience: 4,
      titles: ["Frontend Engineer"],
      job: {
        title: "Frontend Engineer",
        description: "We use React and TypeScript. 3 years of experience.",
        location: "Worldwide",
        tags: ["react"],
        workMode: "remote",
      },
    });

    expect(score.matchingSkills).toEqual(expect.arrayContaining(["TypeScript", "React"]));
    expect(score.matchingSkills).not.toContain("Webflow");
    expect(score.matchScore).toBeGreaterThanOrEqual(70);
    expect(score.provider).toBe("rules");
    expect(score.concerns).toEqual([]);
  });
});
