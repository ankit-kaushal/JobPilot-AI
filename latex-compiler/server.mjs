import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT) || 8080;
const SECRET = process.env.LATEX_COMPILER_SECRET?.trim() || "";
const MAX_BODY_BYTES = 200 * 1024;

function sendJson(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("LaTeX payload too large (max 200 KB)."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function isAuthorized(req) {
  if (!SECRET) return true;
  const auth = req.headers.authorization || "";
  const headerSecret = req.headers["x-compiler-secret"] || "";
  return auth === `Bearer ${SECRET}` || headerSecret === SECRET;
}

function extractLatexError(logText, latexSource) {
  const lines = logText.split("\n");
  const idx = lines.findIndex((line) => line.startsWith("!"));
  if (idx === -1) return "";

  const block = lines.slice(idx, Math.min(lines.length, idx + 8)).join("\n").trim();
  const lineMatch = block.match(/^l\.(\d+)\b/m);
  if (lineMatch && latexSource) {
    const lineNo = Number(lineMatch[1]);
    const srcLines = latexSource.split("\n");
    const srcLine = srcLines[lineNo - 1];
    if (srcLine !== undefined) {
      return `${block}\n\nSource line ${lineNo}:\n${srcLine}`;
    }
  }
  return block;
}

async function compileLatex(latexSource) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "latex-"));
  const texPath = path.join(dir, "resume.tex");
  const pdfPath = path.join(dir, "resume.pdf");
  const logPath = path.join(dir, "resume.log");

  const args = [
    "-interaction=nonstopmode",
    "-halt-on-error",
    "-no-shell-escape",
    "-output-directory",
    dir,
    texPath,
  ];

  try {
    await writeFile(texPath, latexSource, "utf8");
    await execFileAsync("pdflatex", args, { timeout: 30_000 });
    const log = await readFile(logPath, "utf8").catch(() => "");
    if (/Rerun to get/i.test(log)) {
      await execFileAsync("pdflatex", args, { timeout: 30_000 });
    }
    return await readFile(pdfPath);
  } catch (error) {
    const logText = await readFile(logPath, "utf8").catch(() => "");
    const extracted = extractLatexError(logText, latexSource);
    const fallbackMsg = error instanceof Error ? error.message : "pdflatex failed.";
    const err = new Error(extracted || fallbackMsg);
    err.statusCode = 422;
    err.log = logText.slice(-3000);
    throw err;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "GET" && (urlPath === "/" || urlPath === "/health")) {
    return sendJson(res, 200, { ok: true, compiler: "pdflatex" });
  }

  if (req.method === "POST" && urlPath === "/compile") {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { message: "Unauthorized" });
    }
    try {
      const body = await readJsonBody(req);
      const latexSource = typeof body.latexSource === "string" ? body.latexSource : "";
      if (!latexSource.trim()) {
        return sendJson(res, 400, { message: "latexSource is required." });
      }
      if (
        !latexSource.includes("\\documentclass") ||
        !latexSource.includes("\\begin{document}") ||
        !latexSource.includes("\\end{document}")
      ) {
        return sendJson(res, 422, {
          message:
            "Incomplete LaTeX document: missing \\documentclass, \\begin{document}, or \\end{document}. Paste your complete .tex file including the preamble (where commands like \\resumeItem are defined).",
        });
      }
      const pdfBytes = await compileLatex(latexSource);
      res.writeHead(200, {
        "content-type": "application/pdf",
        "content-length": String(pdfBytes.length),
      });
      return res.end(pdfBytes);
    } catch (error) {
      const status = error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 400;
      return sendJson(res, status, {
        message: error instanceof Error ? error.message : "Compilation failed.",
        log: error && typeof error === "object" && "log" in error ? error.log : undefined,
      });
    }
  }

  return sendJson(res, 404, { message: "Not found" });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`LaTeX compiler listening on port ${PORT}`);
});
