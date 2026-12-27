import { expect, it } from "vitest";
import { ensureCompleteLatexDocument } from "./latex-document";

const preamble = "\\documentclass{article}\n\\newcommand{\\first}{A}\n\\newcommand{\\second}{B}\n";
const body = "\\begin{document}\\second\\end{document}";
const master = preamble + "\\begin{document}Old text\\end{document}";

it("keeps both original macros when the generated preamble drops only one", () => {
  const partial = "\\documentclass{article}\n\\newcommand{\\first}{A}\n";
  expect(ensureCompleteLatexDocument(master, partial + body)).toBe(preamble + body);
});

it("restores a missing preamble without duplicating an existing one", () => {
  expect(ensureCompleteLatexDocument(master, body)).toBe(preamble + body);
  expect(ensureCompleteLatexDocument(master, preamble + body)).toBe(preamble + body);
});

it("requests a retry for missing or reversed document markers", () => {
  expect(ensureCompleteLatexDocument(master, "text\\end{document}")).toBeNull();
  expect(ensureCompleteLatexDocument(master, "\\begin{document}text")).toBeNull();
  expect(ensureCompleteLatexDocument(master, "\\end{document}\\begin{document}")).toBeNull();
});

it("leaves fragment templates alone", () => {
  expect(ensureCompleteLatexDocument("Old text", "New text")).toBe("New text");
});
