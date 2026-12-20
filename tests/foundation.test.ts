import { describe, expect, it } from "vitest";
import { parsePagination } from "../src/lib/mongodb/pagination";
import { sanitizeMongoError } from "../src/lib/mongodb/errors";
import { buildUriFromParts, getMongoUri } from "../src/lib/mongodb/uri";
import { recentWeekKeys, startOfWeekKey } from "../src/lib/utils/dates";
import { jobMatchSchema } from "../src/lib/validators/job-match";
import { buildJobDedupeKey, isJobExpired } from "../src/services/jobs/dedupe";

describe("MongoDB URI", () => {
  it("builds an Atlas URI from the database parts", () => {
    const uri = buildUriFromParts({
      DB_USERNAME: "user name",
      DB_PASSWORD: "p@ss:word",
      DB_CLUSTER: "cluster0",
      DB_NAME: "jobpilot",
    });

    expect(uri).toBe(
      "mongodb+srv://user%20name:p%40ss%3Aword@cluster0.s7w4ras.mongodb.net/jobpilot?retryWrites=true&w=majority&appName=cluster0",
    );
  });

  it("returns null when any part is missing", () => {
    expect(buildUriFromParts({ DB_USERNAME: "user" })).toBeNull();
  });

  it("prefers MONGODB_URI over the parts", () => {
    expect(
      getMongoUri({
        MONGODB_URI: "mongodb://localhost:27017/jobpilot",
        DB_USERNAME: "user",
        DB_PASSWORD: "secret",
        DB_CLUSTER: "cluster0",
        DB_NAME: "jobpilot",
      }),
    ).toBe("mongodb://localhost:27017/jobpilot");
  });
});

describe("MongoDB errors", () => {
  it("removes credentials from connection strings", () => {
    const error = new Error(
      "failed mongodb+srv://user:secret@cluster0.s7w4ras.mongodb.net/jobpilot",
    );
    expect(sanitizeMongoError(error)).not.toContain("secret");
    expect(sanitizeMongoError(error)).toContain("mongodb://[redacted]");
  });

  it("uses a stable message for authentication failures", () => {
    expect(sanitizeMongoError(new Error("bad auth : authentication failed"))).toBe(
      "MongoDB rejected the username or password.",
    );
  });
});

describe("job identity", () => {
  it("deduplicates the same listing and keeps external ids distinct", () => {
    const first = buildJobDedupeKey({
      company: "Acme",
      title: "Frontend Engineer",
      applicationUrl: "https://example.com/jobs/1/",
    });
    const second = buildJobDedupeKey({
      company: " acme ",
      title: "frontend engineer",
      applicationUrl: "https://example.com/jobs/1",
    });
    const external = buildJobDedupeKey({
      source: "Board",
      externalId: "42",
      company: "Acme",
      title: "Frontend Engineer",
    });

    expect(first).toBe(second);
    expect(external).not.toBe(first);
  });

  it("treats closed roles and past expiry dates as expired", () => {
    expect(isJobExpired({ status: "closed" })).toBe(true);
    expect(
      isJobExpired({
        status: "active",
        expiresAt: new Date("2020-01-01T00:00:00.000Z"),
      }),
    ).toBe(true);
    expect(
      isJobExpired(
        { status: "active", expiresAt: new Date("2030-01-01T00:00:00.000Z") },
        new Date("2026-01-01T00:00:00.000Z"),
      ),
    ).toBe(false);
  });
});

describe("pagination", () => {
  it("clamps invalid pages and oversized limits", () => {
    expect(parsePagination({ page: "0", limit: "500" })).toEqual({
      page: 1,
      limit: 50,
      skip: 0,
    });
    expect(parsePagination({ page: "3", limit: "10" })).toEqual({
      page: 3,
      limit: 10,
      skip: 20,
    });
  });
});

describe("dates", () => {
  it("builds Monday week keys", () => {
    expect(startOfWeekKey("2026-11-08")).toBe("2026-11-02");
    expect(recentWeekKeys(8, new Date("2026-11-08T12:00:00.000Z"))).toHaveLength(8);
  });
});

describe("job match schema", () => {
  it("accepts the structured match example", () => {
    const parsed = jobMatchSchema.parse({
      matchScore: 88,
      skillMatch: 92,
      experienceMatch: 85,
      locationMatch: 100,
      seniorityMatch: 90,
      matchingSkills: ["React", "TypeScript", "Next.js"],
      missingSkills: ["AWS"],
      recommendation: "Strong Match",
      reason: "Strong frontend experience matching the requirements.",
    });

    expect(parsed.matchScore).toBe(88);
    expect(parsed.missingSkills).toEqual(["AWS"]);
  });
});
