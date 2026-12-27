export function ensureCompleteLatexDocument(masterLatex: string, updatedLatex: string): string | null {
  const begin = "\\begin{document}";
  const masterStart = masterLatex.indexOf(begin);
  if (masterStart === -1) return updatedLatex;

  const start = updatedLatex.indexOf(begin);
  if (start === -1 || updatedLatex.indexOf("\\end{document}", start + begin.length) === -1) {
    return null;
  }

  // Only the body is editable. A generated preamble can silently drop individual macros.
  return masterLatex.slice(0, masterStart) + updatedLatex.slice(start);
}
