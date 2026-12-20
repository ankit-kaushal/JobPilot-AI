const skills = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Redux",
  "Apollo GraphQL",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Chakra UI",
  "React Native",
  "Webflow",
  "Git",
  "GitHub Actions",
  "CI/CD",
  "Cursor",
  "Claude Code",
  "AI-assisted development",
];

export const ownerSeed = {
  name: "Ankit Kaushal",
  role: "owner" as const,
};

export const profileSeed = {
  name: "Ankit Kaushal",
  yearsOfExperience: 4,
  specialization: "Frontend Engineering",
  skills,
  technologies: skills,
  portfolioUrl: "https://ankitkaushal.in",
  githubUrl: "https://github.com/ankit-kaushal",
  employmentPreferences: {
    workModes: [],
    employmentTypes: [],
    titles: ["Frontend Engineer"],
  },
  education: [
    {
      institution: "IIIT Kalyani",
      degree: "B.Tech",
      field: "Computer Science and Engineering",
      startYear: 2018,
      endYear: 2022,
    },
  ],
  workExperience: [
    {
      company: "Silverlabs India Pvt Ltd / Rizzle",
      title: "Frontend Engineer",
      startDate: new Date("2024-10-01T00:00:00.000Z"),
      endDate: new Date("2026-10-01T00:00:00.000Z"),
      current: false,
    },
    {
      company: "Cogoport",
      title: "Software Development Engineer",
      startDate: new Date("2022-07-01T00:00:00.000Z"),
      endDate: new Date("2024-09-30T00:00:00.000Z"),
      current: false,
    },
    {
      company: "Cogoport",
      title: "Software Engineering Intern",
      startDate: new Date("2022-01-01T00:00:00.000Z"),
      endDate: new Date("2022-06-30T00:00:00.000Z"),
      current: false,
    },
  ],
};

export const preferenceSeed = {
  jobTitles: ["Frontend Engineer"],
  matchThreshold: 70,
  ai: { provider: "gemini" as const },
  notifications: {
    email: false,
    followUpReminders: true,
    newMatches: true,
  },
  browserAutomation: {
    enabled: false,
    requireApproval: true,
    headless: true,
  },
  theme: "system" as const,
};
