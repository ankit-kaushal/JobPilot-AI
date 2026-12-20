"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Checkbox, Empty, Input, Modal, Segmented, Select, Tag } from "antd";
import { ArrowLeft, Copy, Download, ExternalLink, FileCode2, RefreshCw, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { PdfPreviewSkeleton, SkeletonBlock, Spinner } from "@/components/ui/loaders";
import { api } from "@/lib/api/client";
import {
  diffLines,
  extractJdMatches,
  STARTER_LATEX_TEMPLATE,
  textToStarterLatex,
} from "@/lib/resume/latex";

export interface ResumeListRow {
  id: string;
  label: string;
  kind: string;
  format?: "file" | "latex";
  isMaster: boolean;
  version: number;
  excerpt?: string;
  status: string;
  highlights: string[];
}

export interface JobOption {
  id: string;
  title: string;
  company: string;
}

interface TailorPointChange {
  section: string;
  action: "added" | "updated" | "removed";
  before?: string;
  after?: string;
  reason: string;
}

interface TailorResponse {
  masterLatex: string;
  updatedLatex: string;
  addedSkills: string[];
  removedSkills: string[];
  modifiedPoints: TailorPointChange[];
  summary: string;
}

async function fetchPdfBlob(
  label: string,
  latexSource: string,
): Promise<{ blob: Blob; engine: string }> {
  const response = await fetch("/api/resumes/preview-pdf", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ label, latexSource }),
  });
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message || "Could not render PDF.");
  }
  const engine = response.headers.get("x-pdf-engine") || "fallback";
  return { blob: await response.blob(), engine };
}

function openInOverleaf(latexSource: string) {
  if (!latexSource.trim()) {
    toast.error("LaTeX source is empty.");
    return;
  }
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "https://www.overleaf.com/docs";
  form.target = "_blank";

  const input = document.createElement("input");
  input.type = "hidden";
  input.name = "encoded_snip";
  input.value = encodeURIComponent(latexSource);
  form.appendChild(input);

  document.body.appendChild(form);
  form.submit();
  form.remove();
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PdfPreviewFrame({
  label,
  latexSource,
  ready = true,
}: {
  label: string;
  latexSource: string;
  ready?: boolean;
}) {
  const [pdfUrl, setPdfUrl] = useState<string>("");
  const [engine, setEngine] = useState<string>("");
  const [compiledSource, setCompiledSource] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const activeUrlRef = useRef<string>("");
  const autoCompiledRef = useRef(false);

  const renderPreview = useCallback(async (title: string, source: string) => {
    if (!source.trim()) {
      setErrorMsg("Enter LaTeX code to preview PDF.");
      return;
    }
    setLoading(true);
    setSlowNotice(false);
    setErrorMsg("");
    const slowTimer = window.setTimeout(() => setSlowNotice(true), 2500);
    try {
      const result = await fetchPdfBlob(title, source);
      const nextUrl = URL.createObjectURL(result.blob);
      if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = nextUrl;
      setPdfUrl(nextUrl);
      setEngine(result.engine);
      setCompiledSource(source);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "PDF preview failed.");
    } finally {
      window.clearTimeout(slowTimer);
      setLoading(false);
      setSlowNotice(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || autoCompiledRef.current || !latexSource.trim()) return;
    autoCompiledRef.current = true;
    const timer = window.setTimeout(() => {
      void renderPreview(label, latexSource);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ready, label, latexSource, renderPreview]);

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = "";
      }
    };
  }, []);

  const isStale = compiledSource !== null && compiledSource !== latexSource;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">PDF Preview</span>
          {engine === "remote-pdflatex" || engine === "local-latex" ? (
            <Tag color="green">pdflatex</Tag>
          ) : engine === "fallback" ? (
            <Tag color="amber">Text fallback</Tag>
          ) : null}
          {isStale ? (
            <Tag color="blue">Edited — click Compile PDF</Tag>
          ) : null}
        </div>
        <Button
          size="small"
          type={isStale || !pdfUrl ? "primary" : "default"}
          icon={<RefreshCw className="h-3 w-3" />}
          loading={loading}
          disabled={!ready}
          onClick={() => void renderPreview(label, latexSource)}
        >
          {isStale || !pdfUrl ? "Compile PDF" : "Recompile PDF"}
        </Button>
      </div>
      {errorMsg ? (
        <div className="flex h-[540px] items-center justify-center overflow-auto rounded-lg border border-dashed border-rose-500/40 bg-rose-500/5 p-6">
          <pre className="max-w-full whitespace-pre-wrap font-mono text-xs leading-5 text-rose-600 dark:text-rose-400">
            {errorMsg}
          </pre>
        </div>
      ) : !ready || (loading && !pdfUrl) ? (
        <PdfPreviewSkeleton
          message={
            !ready
              ? "Loading resume…"
              : slowNotice
                ? "Waking Render LaTeX compiler (first compile after idle can take ~30–50s)…"
                : "Compiling PDF…"
          }
        />
      ) : pdfUrl ? (
        <div className="relative">
          <iframe
            title="PDF Preview"
            src={pdfUrl}
            className="h-[540px] w-full rounded-lg border border-border bg-white"
          />
          {loading ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg bg-background/60 backdrop-blur-[1px]">
              <Spinner
                size="lg"
                label={
                  slowNotice
                    ? "Waking Render LaTeX compiler…"
                    : "Recompiling PDF…"
                }
              />
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex h-[540px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border p-6 text-center">
          <p className="text-xs text-muted">Click Compile PDF to render the preview.</p>
          <Button
            type="primary"
            size="small"
            icon={<RefreshCw className="h-3 w-3" />}
            onClick={() => void renderPreview(label, latexSource)}
          >
            Compile PDF
          </Button>
        </div>
      )}
    </div>
  );
}

export function LatexEditorView({
  resumes,
  resumeId,
  onSelectId,
  onBack,
  onTailor,
  onReload,
}: {
  resumes: ResumeListRow[];
  resumeId: string | undefined;
  onSelectId: (id: string | undefined) => void;
  onBack: () => void;
  onTailor: (id: string | undefined) => void;
  onReload: () => Promise<void>;
}) {
  const [editorView, setEditorView] = useState<"split" | "code" | "pdf">("split");
  const [label, setLabel] = useState("Master LaTeX Resume");
  const [isMaster, setIsMaster] = useState(true);
  const [latexSource, setLatexSource] = useState(STARTER_LATEX_TEMPLATE);
  const [loadingSource, setLoadingSource] = useState(Boolean(resumeId));
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const texInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!resumeId) {
        setLabel("Master LaTeX Resume");
        setIsMaster(resumes.every((r) => !r.isMaster));
        setLatexSource(STARTER_LATEX_TEMPLATE);
        setLoadingSource(false);
        return;
      }
      setLoadingSource(true);
      api<{
        id: string;
        label: string;
        isMaster: boolean;
        latexSource?: string;
        extractedText?: string;
      }>(`/api/resumes/${resumeId}`)
        .then((detail) => {
          setLabel(detail.label);
          setIsMaster(detail.isMaster);
          if (detail.latexSource) {
            setLatexSource(detail.latexSource);
          } else if (detail.extractedText) {
            setLatexSource(textToStarterLatex(detail.label, detail.extractedText));
          }
        })
        .catch((error: Error) => toast.error(error.message))
        .finally(() => setLoadingSource(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [resumeId, resumes]);

  async function saveCurrentLatex(): Promise<string | null> {
    if (!latexSource.trim()) {
      toast.error("Paste your LaTeX code first.");
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        label: label.trim() || "Master LaTeX Resume",
        latexSource,
        isMaster,
      };
      const saved = resumeId
        ? await api<{ id: string }>(`/api/resumes/${resumeId}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await api<{ id: string }>("/api/resumes", {
            method: "POST",
            body: JSON.stringify(payload),
          });
      toast.success("LaTeX resume saved.");
      await onReload();
      onSelectId(saved.id);
      return saved.id;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save LaTeX.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadPdf() {
    setDownloadingPdf(true);
    try {
      const { blob } = await fetchPdfBlob(label.trim() || "resume", latexSource);
      const safeName = (label.trim() || "resume").replace(/[^\w.-]+/g, "_");
      triggerBlobDownload(blob, `${safeName}.pdf`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  }

  function handleDownloadTex() {
    const safeName = (label.trim() || "resume").replace(/[^\w.-]+/g, "_");
    triggerBlobDownload(
      new Blob([latexSource], { type: "application/x-tex;charset=utf-8" }),
      `${safeName}.tex`,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button icon={<ArrowLeft className="h-4 w-4" />} onClick={onBack}>
          All resumes
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<Upload className="h-4 w-4" />} onClick={() => texInputRef.current?.click()}>
            Import .tex
          </Button>
          <input
            ref={texInputRef}
            type="file"
            accept=".tex,text/x-tex,text/plain"
            hidden
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setLatexSource(await file.text());
              setLabel(file.name.replace(/\.tex$/i, "") || "Master LaTeX Resume");
              toast.success("Loaded .tex file into editor.");
              event.target.value = "";
            }}
          />
          <Button
            icon={<FileCode2 className="h-4 w-4" />}
            onClick={() => setLatexSource(STARTER_LATEX_TEMPLATE)}
          >
            Starter template
          </Button>
          <Segmented
            value={editorView}
            onChange={(v) => setEditorView(v as "split" | "code" | "pdf")}
            options={[
              { label: "Split (LaTeX + PDF)", value: "split" },
              { label: "LaTeX", value: "code" },
              { label: "PDF Preview", value: "pdf" },
            ]}
          />
        </div>
      </div>

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              className="w-72"
              placeholder="Resume name"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
            <Checkbox checked={isMaster} onChange={(e) => setIsMaster(e.target.checked)}>
              Set as Master resume
            </Checkbox>
          </div>
          {loadingSource ? <Spinner size="sm" label="Loading resume…" /> : null}
        </div>

        <div className={`grid gap-4 ${editorView === "split" ? "lg:grid-cols-2" : "grid-cols-1"}`}>
          {editorView !== "pdf" ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted">LaTeX Source (.tex)</span>
              {loadingSource ? (
                <div className="flex h-[540px] flex-col gap-2.5 rounded-lg border border-border bg-background p-4">
                  <SkeletonBlock className="h-4 w-2/3" />
                  <SkeletonBlock className="h-4 w-1/2" />
                  <SkeletonBlock className="h-4 w-5/6" />
                  <SkeletonBlock className="h-4 w-3/4" />
                  <SkeletonBlock className="h-4 w-4/5" />
                  <SkeletonBlock className="h-4 w-1/2" />
                </div>
              ) : (
                <textarea
                  rows={24}
                  spellCheck={false}
                  value={latexSource}
                  onChange={(event) => setLatexSource(event.target.value)}
                  placeholder="Paste your LaTeX resume code here…"
                  className="h-[540px] w-full rounded-lg border border-border bg-background p-3 font-mono text-xs leading-5 text-foreground focus:border-accent focus:outline-none"
                />
              )}
            </div>
          ) : null}

          {editorView !== "code" ? (
            <PdfPreviewFrame
              key={resumeId ?? "new"}
              label={label}
              latexSource={latexSource}
              ready={!loadingSource}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap gap-2">
            <Button
              icon={<Download className="h-3.5 w-3.5" />}
              loading={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
            >
              Download PDF
            </Button>
            <Button onClick={handleDownloadTex}>Download .tex</Button>
            <Button
              icon={<Copy className="h-3.5 w-3.5" />}
              onClick={() => {
                void navigator.clipboard.writeText(latexSource);
                toast.success("LaTeX copied.");
              }}
            >
              Copy LaTeX
            </Button>
            <Button
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => openInOverleaf(latexSource)}
            >
              Open in Overleaf
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              icon={<Sparkles className="h-4 w-4" />}
              onClick={async () => {
                const savedId = resumeId ?? (await saveCurrentLatex());
                if (savedId) onTailor(savedId);
              }}
            >
              Tailor according to JD
            </Button>
            <Button type="primary" loading={saving} onClick={() => void saveCurrentLatex()}>
              {resumeId ? "Save changes" : "Save LaTeX"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function TailorJdView({
  resumes,
  jobs,
  initialResumeId,
  onBack,
  onSaved,
}: {
  resumes: ResumeListRow[];
  jobs: JobOption[];
  initialResumeId: string | undefined;
  onBack: () => void;
  onSaved: (newId: string) => Promise<void>;
}) {
  const [selectedResumeId, setSelectedResumeId] = useState<string | undefined>(
    initialResumeId ?? resumes.find((r) => r.isMaster)?.id ?? resumes[0]?.id,
  );
  const [sourceLabel, setSourceLabel] = useState("");
  const [sourceLatex, setSourceLatex] = useState("");

  const [selectedJobId, setSelectedJobId] = useState<string | undefined>();
  const [targetTitle, setTargetTitle] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [tailoring, setTailoring] = useState(false);

  const [tailoredLatex, setTailoredLatex] = useState("");
  const [tailorResult, setTailorResult] = useState<TailorResponse | null>(null);
  const [resultView, setResultView] = useState<"diff" | "edit" | "pdf">("diff");
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Save LaTeX & Download modal
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [alsoDownloadTex, setAlsoDownloadTex] = useState(false);
  const [savingAndDownloading, setSavingAndDownloading] = useState(false);

  useEffect(() => {
    if (initialResumeId) setSelectedResumeId(initialResumeId);
  }, [initialResumeId]);

  useEffect(() => {
    if (!selectedResumeId) {
      setSourceLabel("");
      setSourceLatex("");
      return;
    }
    api<{
      id: string;
      label: string;
      latexSource?: string;
      extractedText?: string;
    }>(`/api/resumes/${selectedResumeId}`)
      .then((detail) => {
        setSourceLabel(detail.label);
        setSourceLatex(
          detail.latexSource ||
            (detail.extractedText ? textToStarterLatex(detail.label, detail.extractedText) : STARTER_LATEX_TEMPLATE),
        );
      })
      .catch((error: Error) => toast.error(error.message));
  }, [selectedResumeId]);

  const jdKeywords = useMemo(
    () => extractJdMatches(sourceLatex, jobDescription),
    [sourceLatex, jobDescription],
  );

  const diffRows = useMemo(() => {
    if (!tailoredLatex) return [];
    return diffLines(tailorResult?.masterLatex ?? sourceLatex, tailoredLatex);
  }, [tailorResult?.masterLatex, sourceLatex, tailoredLatex]);

  async function loadSavedJob(jobId: string | undefined) {
    setSelectedJobId(jobId);
    if (!jobId) return;
    try {
      const data = await api<{
        job: { title: string; company: string; description?: string };
      }>(`/api/jobs/${jobId}`);
      setTargetTitle(data.job.title || "");
      setTargetCompany(data.job.company || "");
      setJobDescription(data.job.description || "");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load job description.");
    }
  }

  function appendInstruction(snippet: string) {
    setInstructions((prev) => (prev.trim() ? `${prev.trim()}\n${snippet}` : snippet));
  }

  async function runAiTailor() {
    if (!selectedResumeId) {
      toast.error("Select a resume from the dropdown first.");
      return;
    }
    if (!jobDescription.trim()) {
      toast.error("Paste a job description first.");
      return;
    }
    setTailoring(true);
    try {
      const result = await api<TailorResponse>(`/api/resumes/${selectedResumeId}/tailor-latex`, {
        method: "POST",
        body: JSON.stringify({
          jobDescription,
          title: targetTitle.trim() || undefined,
          company: targetCompany.trim() || undefined,
          instructions: instructions.trim() || undefined,
          latexOverride: sourceLatex || undefined,
        }),
      });
      setTailorResult(result);
      setTailoredLatex(result.updatedLatex);
      setResultView("diff");
      toast.success("Resume modified according to JD.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not tailor resume.");
    } finally {
      setTailoring(false);
    }
  }

  function startManualEdit() {
    if (!selectedResumeId || !sourceLatex.trim()) {
      toast.error("Select a resume first.");
      return;
    }
    setTailorResult(null);
    setTailoredLatex(sourceLatex);
    setResultView("edit");
  }

  function suggestedSaveName(): string {
    const base = sourceLabel.trim() || "Resume";
    const suffix = targetCompany.trim() || targetTitle.trim() || "Tailored";
    return `${base} · ${suffix}`;
  }

  async function downloadModifiedPdf(fileNameBase: string) {
    setDownloadingPdf(true);
    try {
      const { blob } = await fetchPdfBlob(fileNameBase, tailoredLatex);
      const safeName = fileNameBase.replace(/[^\w.-]+/g, "_") || "tailored-resume";
      triggerBlobDownload(blob, `${safeName}.pdf`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not generate PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleSaveLatexAndDownload() {
    const name = saveName.trim();
    if (!name) {
      toast.error("Enter a name for the resume.");
      return;
    }
    setSavingAndDownloading(true);
    try {
      const saved = await api<{ id: string }>("/api/resumes", {
        method: "POST",
        body: JSON.stringify({
          label: name,
          latexSource: tailoredLatex,
          isMaster: false,
          parentId: selectedResumeId,
          jobId: selectedJobId,
          jobDescription: jobDescription.trim() || undefined,
          tailorSummary: tailorResult
            ? {
                summary: tailorResult.summary,
                addedSkills: tailorResult.addedSkills,
                removedSkills: tailorResult.removedSkills,
                changes: tailorResult.modifiedPoints,
              }
            : undefined,
        }),
      });

      const { blob } = await fetchPdfBlob(name, tailoredLatex);
      const safeName = name.replace(/[^\w.-]+/g, "_") || "resume";
      triggerBlobDownload(blob, `${safeName}.pdf`);

      if (alsoDownloadTex) {
        triggerBlobDownload(
          new Blob([tailoredLatex], { type: "application/x-tex;charset=utf-8" }),
          `${safeName}.tex`,
        );
      }

      toast.success(`Saved "${name}" and downloaded PDF.`);
      setSaveModalOpen(false);
      await onSaved(saved.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save and download.");
    } finally {
      setSavingAndDownloading(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button icon={<ArrowLeft className="h-4 w-4" />} onClick={onBack}>
          All resumes
        </Button>
      </div>

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">Select resume to tailor</span>
            <Select
              placeholder="Choose any saved resume…"
              value={selectedResumeId}
              onChange={(value) => {
                setSelectedResumeId(value);
                setTailoredLatex("");
                setTailorResult(null);
              }}
              options={resumes.map((r) => ({
                value: r.id,
                label: `${r.label}${r.isMaster ? " (Master)" : ` (v${r.version})`} · ${r.format === "latex" ? "LaTeX" : "File"}`,
              }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">Or pick a saved job (optional)</span>
            <Select
              allowClear
              placeholder="Load JD from Jobs…"
              value={selectedJobId}
              onChange={(val) => void loadSavedJob(val)}
              options={jobs.map((j) => ({ value: j.id, label: `${j.title} · ${j.company}` }))}
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Input
            placeholder="Target role (optional, e.g. Frontend Engineer)"
            value={targetTitle}
            onChange={(event) => setTargetTitle(event.target.value)}
          />
          <Input
            placeholder="Company name (optional, e.g. Vercel)"
            value={targetCompany}
            onChange={(event) => setTargetCompany(event.target.value)}
          />
        </div>

        <Input.TextArea
          rows={7}
          placeholder="Copy & paste the job description here…"
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
        />

        {jobDescription.trim() && sourceLatex ? (
          <div className="rounded-lg border border-border bg-background/50 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-muted">Matched in resume:</span>
              {jdKeywords.matched.length === 0 ? (
                <span className="text-muted">None detected</span>
              ) : (
                jdKeywords.matched.map((skill) => (
                  <Tag key={skill} color="green">{skill}</Tag>
                ))
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-muted">Missing from resume (click to add):</span>
              {jdKeywords.missing.length === 0 ? (
                <span className="text-muted">All detected JD skills are already present!</span>
              ) : (
                jdKeywords.missing.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => appendInstruction(`Add "${skill}" to Skills and highlight it in relevant bullets.`)}
                    className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-600 hover:bg-amber-500/20 dark:text-amber-300"
                  >
                    + {skill}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted">
              Skills / point instructions (what to add, remove, or change)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => appendInstruction("Add missing keywords from the JD into the Skills section.")}
                className="rounded border border-border px-2 py-0.5 text-xs text-muted hover:border-accent hover:text-accent"
              >
                + Add JD skills
              </button>
              <button
                type="button"
                onClick={() => appendInstruction("Remove unrelated skills/points not relevant to this JD.")}
                className="rounded border border-border px-2 py-0.5 text-xs text-muted hover:border-accent hover:text-accent"
              >
                − Remove unrelated points
              </button>
            </div>
          </div>
          <Input.TextArea
            rows={3}
            placeholder="Optional: e.g. Add GraphQL & Playwright to Skills, remove older internship bullet, emphasize Next.js performance…"
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="primary"
            icon={<Sparkles className="h-4 w-4" />}
            loading={tailoring}
            disabled={!selectedResumeId}
            onClick={() => void runAiTailor()}
          >
            Tailor with AI
          </Button>
          <Button disabled={!selectedResumeId} onClick={startManualEdit}>
            Modify LaTeX manually
          </Button>
        </div>
      </section>

      {tailoring ? (
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-5 w-40" />
            <Spinner size="sm" label="Tailoring LaTeX according to JD…" />
          </div>
          <SkeletonBlock className="h-20 w-full" />
          <SkeletonBlock className="h-64 w-full" />
        </section>
      ) : tailoredLatex ? (
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Modified Resume</h2>
            <Segmented
              size="small"
              value={resultView}
              onChange={(v) => setResultView(v as "diff" | "edit" | "pdf")}
              options={[
                { label: "Visual Diff", value: "diff" },
                { label: "Edit LaTeX", value: "edit" },
                { label: "PDF Preview", value: "pdf" },
              ]}
            />
          </div>

          {tailorResult ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-background/40 p-4 text-sm">
              <p>{tailorResult.summary}</p>
              <div className="flex flex-wrap gap-4 text-xs">
                {tailorResult.addedSkills.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">Added:</span>
                    {tailorResult.addedSkills.map((s) => (
                      <Tag key={s} color="green">+ {s}</Tag>
                    ))}
                  </div>
                ) : null}
                {tailorResult.removedSkills.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-semibold text-rose-600 dark:text-rose-400">Removed:</span>
                    {tailorResult.removedSkills.map((s) => (
                      <Tag key={s} color="red">− {s}</Tag>
                    ))}
                  </div>
                ) : null}
              </div>
              {tailorResult.modifiedPoints.length > 0 ? (
                <ul className="flex flex-col gap-2 border-t border-border pt-3 text-xs">
                  {tailorResult.modifiedPoints.map((change, index) => (
                    <li key={index} className="rounded border border-border bg-surface p-2.5">
                      <div className="flex items-center gap-2">
                        <Tag color={change.action === "added" ? "green" : change.action === "removed" ? "red" : "blue"}>
                          {change.action}
                        </Tag>
                        <span className="font-semibold">{change.section}</span>
                        <span className="text-muted">· {change.reason}</span>
                      </div>
                      {change.before ? (
                        <p className="mt-1 text-rose-600 line-through dark:text-rose-400">{change.before}</p>
                      ) : null}
                      {change.after ? (
                        <p className="mt-1 text-emerald-700 dark:text-emerald-300">{change.after}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {resultView === "diff" ? (
            <div className="max-h-[480px] overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs leading-5">
              {diffRows.map((row, idx) => (
                <div
                  key={idx}
                  className={
                    row.type === "add"
                      ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : row.type === "remove"
                        ? "bg-rose-500/15 text-rose-800 dark:text-rose-300"
                        : "text-muted"
                  }
                >
                  <span className="mr-2 inline-block w-4 select-none opacity-70">
                    {row.type === "add" ? "+" : row.type === "remove" ? "-" : " "}
                  </span>
                  <span className="whitespace-pre-wrap">{row.line || " "}</span>
                </div>
              ))}
            </div>
          ) : resultView === "edit" ? (
            <textarea
              rows={20}
              spellCheck={false}
              value={tailoredLatex}
              onChange={(event) => setTailoredLatex(event.target.value)}
              className="h-[480px] w-full rounded-lg border border-border bg-background p-3 font-mono text-xs leading-5 text-foreground focus:border-accent focus:outline-none"
            />
          ) : (
            <PdfPreviewFrame label={suggestedSaveName()} latexSource={tailoredLatex} />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="flex flex-wrap gap-2">
              <Button
                icon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => {
                  void navigator.clipboard.writeText(tailoredLatex);
                  toast.success("Modified LaTeX copied.");
                }}
              >
                Copy LaTeX
              </Button>
              <Button
                icon={<ExternalLink className="h-3.5 w-3.5" />}
                onClick={() => openInOverleaf(tailoredLatex)}
              >
                Open in Overleaf
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                icon={<Download className="h-3.5 w-3.5" />}
                loading={downloadingPdf}
                onClick={() => void downloadModifiedPdf(suggestedSaveName())}
              >
                Download in PDF
              </Button>
              <Button
                type="primary"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  setSaveName(suggestedSaveName());
                  setSaveModalOpen(true);
                }}
              >
                Save LaTeX &amp; Download
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <Empty description="Select a resume, paste a job description, and click Tailor with AI (or Modify LaTeX manually)." />
      )}

      <Modal
        title="Save LaTeX & Download"
        open={saveModalOpen}
        onCancel={() => setSaveModalOpen(false)}
        onOk={() => void handleSaveLatexAndDownload()}
        confirmLoading={savingAndDownloading}
        okText="Save & Download PDF"
      >
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              In what name should this resume be saved?
            </span>
            <Input
              autoFocus
              placeholder="e.g. Frontend Engineer · Vercel"
              value={saveName}
              onChange={(event) => setSaveName(event.target.value)}
            />
          </label>
          <Checkbox
            checked={alsoDownloadTex}
            onChange={(event) => setAlsoDownloadTex(event.target.checked)}
          >
            Also download the .tex source file
          </Checkbox>
        </div>
      </Modal>
    </div>
  );
}
