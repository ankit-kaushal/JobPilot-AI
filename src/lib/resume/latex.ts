export interface DiffLine {
  type: "same" | "add" | "remove";
  line: string;
}

export interface ParsedResumeSection {
  title: string;
  items: string[];
}

export interface JdKeywordAnalysis {
  matched: string[];
  missing: string[];
}

const KNOWN_SKILLS = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Redux",
  "Zustand",
  "GraphQL",
  "Apollo",
  "REST",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Sass",
  "Node.js",
  "Express",
  "NestJS",
  "Python",
  "Django",
  "FastAPI",
  "Go",
  "Java",
  "Spring Boot",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Prisma",
  "Mongoose",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Vercel",
  "CI/CD",
  "GitHub Actions",
  "Git",
  "Webpack",
  "Vite",
  "Turbopack",
  "Jest",
  "Vitest",
  "Playwright",
  "Cypress",
  "React Native",
  "WebSockets",
  "Micro-frontends",
  "Design Systems",
  "Accessibility",
  "Performance Optimization",
  "SEO",
  "SSR",
  "Testing Library",
  "Storybook",
  "Figma",
];

export const STARTER_LATEX_TEMPLATE = `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=0.6in]{geometry}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\pagestyle{empty}

\\begin{document}

\\begin{center}
  {\\LARGE \\textbf{Your Name}} \\\\[4pt]
  Bengaluru, India \\;|\\; you@example.com \\;|\\; +91 98765 43210 \\;|\\;
  \\href{https://github.com/username}{GitHub} \\;|\\;
  \\href{https://linkedin.com/in/username}{LinkedIn}
\\end{center}

\\section*{Summary}
Frontend Engineer with 4+ years of experience building fast, accessible web applications with React, TypeScript, and Next.js.

\\section*{Skills}
\\begin{itemize}[leftmargin=*,nosep]
  \\item \\textbf{Languages:} TypeScript, JavaScript (ES6+), HTML5, CSS3
  \\item \\textbf{Frameworks:} React, Next.js, Redux, Tailwind CSS
  \\item \\textbf{Tools:} Git, GitHub Actions, Vitest, Docker
\\end{itemize}

\\section*{Experience}
\\textbf{Senior Frontend Engineer} --- Acme Corp \\hfill \\textit{Jan 2024 -- Present}
\\begin{itemize}[leftmargin=*,nosep]
  \\item Built and maintained core customer workflows using React, TypeScript, and Next.js App Router.
  \\item Improved Core Web Vitals (LCP and INP) by 35\\% via code splitting and caching.
\\end{itemize}

\\section*{Education}
\\textbf{B.Tech in Computer Science} --- University Name \\hfill \\textit{2018 -- 2022}

\\end{document}
`;

function stripComments(latex: string): string {
  return latex
    .split("\n")
    .map((line) => line.replace(/(^|[^\\])%.*$/, "$1"))
    .join("\n");
}

function unescapeLatex(text: string): string {
  return text
    .replace(/\\&/g, "&")
    .replace(/\\%/g, "%")
    .replace(/\\\$/g, "$")
    .replace(/\\#/g, "#")
    .replace(/\\_/g, "_")
    .replace(/\\\{/g, "{")
    .replace(/\\\}/g, "}")
    .replace(/--/g, "–")
    .replace(/\\;/g, " ")
    .replace(/\\,/g, " ")
    .replace(/~/g, " ");
}

function unwrapCommands(text: string): string {
  let out = text;
  // Iteratively unwrap common formatting macros
  for (let pass = 0; pass < 4; pass += 1) {
    out = out
      .replace(/\\href\{[^}]*\}\{([^{}]*)\}/g, "$1")
      .replace(/\\url\{([^{}]*)\}/g, "$1")
      .replace(/\\(?:textbf|textit|emph|underline|textsc|texttt|text|mbox|LARGE|Large|large|small|footnotesize)\{([^{}]*)\}/g, "$1")
      .replace(/\\resumeSubheading\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, "$1 — $3 ($2, $4)")
      .replace(/\\resumeProjectHeading\{([^{}]*)\}\{([^{}]*)\}/g, "$1 ($2)")
      .replace(/\\resumeItem\{([^{}]*)\}/g, "• $1")
      .replace(/\\section\*?\{([^{}]*)\}/g, "\n$1\n")
      .replace(/\\subsection\*?\{([^{}]*)\}/g, "\n$1\n");
  }
  return out;
}

export function latexToPlainText(latex: string): string {
  const source = stripComments(latex);
  const bodyMatch = source.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = bodyMatch ? bodyMatch[1] : source;

  let text = unwrapCommands(body);
  text = text
    .replace(/\\begin\{(?:itemize|enumerate|description|resumeSubHeadingList|resumeItemList)\}(?:\[[^\]]*\])?/g, "\n")
    .replace(/\\end\{(?:itemize|enumerate|description|resumeSubHeadingList|resumeItemList)\}/g, "\n")
    .replace(/\\begin\{[^}]+\}(?:\[[^\]]*\])?/g, "\n")
    .replace(/\\end\{[^}]+\}/g, "\n")
    .replace(/\\item\b\s*/g, "• ")
    .replace(/\\hfill\b/g, " — ")
    .replace(/\\\\(?:\[[^\]]*\])?/g, "\n")
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g, " ")
    .replace(/[{}]/g, "");

  text = unescapeLatex(text);
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, index, arr) => line.length > 0 || (index > 0 && arr[index - 1].length > 0))
    .join("\n")
    .trim();
}

export function extractLatexSections(latex: string): ParsedResumeSection[] {
  const plain = latexToPlainText(latex);
  const lines = plain.split("\n").map((l) => l.trim()).filter(Boolean);
  const sections: ParsedResumeSection[] = [];
  let current: ParsedResumeSection = { title: "Header", items: [] };

  const headingPattern = /^(summary|objective|skills|technical skills|experience|work experience|projects|education|certifications|achievements|publications|awards)$/i;

  for (const line of lines) {
    if (headingPattern.test(line)) {
      if (current.items.length > 0) sections.push(current);
      current = { title: line, items: [] };
    } else {
      current.items.push(line);
    }
  }
  if (current.items.length > 0) sections.push(current);
  return sections;
}

function hasSkillTerm(haystack: string, skill: string): boolean {
  const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, "i").test(haystack);
}

export function extractJdMatches(latex: string, jobDescription: string): JdKeywordAnalysis {
  const jd = jobDescription.trim();
  if (!jd) return { matched: [], missing: [] };

  const plainResume = latexToPlainText(latex).toLowerCase();
  const jdLower = jd.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of KNOWN_SKILLS) {
    if (!hasSkillTerm(jdLower, skill)) continue;
    if (hasSkillTerm(plainResume, skill)) matched.push(skill);
    else missing.push(skill);
  }

  return { matched, missing };
}

export function validateLatexDocument(latex: string): void {
  const trimmed = latex.trim();
  if (!trimmed) {
    throw new Error("LaTeX source cannot be empty.");
  }
  if (trimmed.includes("\\begin{document}") && !trimmed.includes("\\end{document}")) {
    throw new Error("LaTeX source is missing \\end{document}.");
  }
}

export function escapeLatexText(text: string): string {
  return text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}");
}

export function textToStarterLatex(title: string, plainText: string): string {
  const lines = plainText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const safeTitle = escapeLatexText(title || "Candidate Resume");
  const bodyLines: string[] = [];
  let inList = false;

  const headingPattern = /^(summary|objective|skills|technical skills|experience|work experience|projects|education|certifications|achievements|publications|awards)$/i;

  for (const line of lines) {
    if (headingPattern.test(line)) {
      if (inList) {
        bodyLines.push("\\end{itemize}");
        inList = false;
      }
      bodyLines.push(`\n\\section*{${escapeLatexText(line)}}`);
    } else if (/^[•\-*]\s+/.test(line)) {
      if (!inList) {
        bodyLines.push("\\begin{itemize}[leftmargin=*,nosep]");
        inList = true;
      }
      const bullet = line.replace(/^[•\-*]\s+/, "");
      bodyLines.push(`  \\item ${escapeLatexText(bullet)}`);
    } else {
      if (inList) {
        bodyLines.push("\\end{itemize}");
        inList = false;
      }
      const escaped = escapeLatexText(line);
      bodyLines.push(`${escaped.startsWith("[") ? `{}${escaped}` : escaped}\\\\`);
    }
  }
  if (inList) bodyLines.push("\\end{itemize}");

  return [
    "\\documentclass[11pt,a4paper]{article}",
    "\\usepackage[margin=0.6in]{geometry}",
    "\\usepackage{enumitem}",
    "\\usepackage[hidelinks]{hyperref}",
    "\\pagestyle{empty}",
    "",
    "\\begin{document}",
    `\\begin{center}{\\LARGE \\textbf{${safeTitle}}}\\end{center}`,
    ...bodyLines,
    "\\end{document}",
    "",
  ].join("\n");
}

export function diffLines(beforeText: string, afterText: string): DiffLine[] {
  const a = beforeText.split("\n");
  const b = afterText.split("\n");
  const m = a.length;
  const n = b.length;

  // Fallback for very large files to keep diff instantaneous
  if (m * n > 250_000) {
    const out: DiffLine[] = [];
    const afterSet = new Set(b);
    const beforeSet = new Set(a);
    for (const line of a) {
      out.push({ type: afterSet.has(line) ? "same" : "remove", line });
    }
    for (const line of b) {
      if (!beforeSet.has(line)) out.push({ type: "add", line });
    }
    return out;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", line: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "remove", line: a[i] });
      i += 1;
    } else {
      result.push({ type: "add", line: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    result.push({ type: "remove", line: a[i] });
    i += 1;
  }
  while (j < n) {
    result.push({ type: "add", line: b[j] });
    j += 1;
  }
  return result;
}
