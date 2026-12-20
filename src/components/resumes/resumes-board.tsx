"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Empty, Tag } from "antd";
import { Download, Edit3, FileCode2, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  LatexEditorView,
  TailorJdView,
  type JobOption,
  type ResumeListRow,
} from "@/components/resumes/latex-studio";
import { ResumesSkeleton, Spinner } from "@/components/ui/loaders";
import { api } from "@/lib/api/client";

export function ResumesBoard() {
  const [resumes, setResumes] = useState<ResumeListRow[]>([]);
  const [jobs, setJobs] = useState<JobOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"list" | "editor" | "tailor">("list");
  const [activeResumeId, setActiveResumeId] = useState<string | undefined>();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    try {
      const [resumeData, jobData] = await Promise.all([
        api<ResumeListRow[]>("/api/resumes"),
        api<{ items: JobOption[] }>("/api/jobs?limit=50").catch(() => ({ items: [] as JobOption[] })),
      ]);
      setResumes(resumeData);
      setJobs(jobData.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load().catch((error: Error) => toast.error(error.message));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function upload(file: File, master: boolean) {
    setBusy("upload");
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("master", String(master));
      const response = await fetch("/api/resumes", { method: "POST", body });
      const payload = (await response.json()) as { id?: string; format?: string; message?: string };
      if (!response.ok) throw new Error(payload.message || "Upload failed.");
      toast.success("Resume saved.");
      await load();
      if (payload.format === "latex" && payload.id) {
        setActiveResumeId(payload.id);
        setView("editor");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy("");
    }
  }

  async function downloadPdf(resume: ResumeListRow) {
    setDownloadingId(resume.id);
    try {
      const response = await fetch(`/api/resumes/${resume.id}/export`);
      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(err.message || "Could not export PDF.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${resume.label.replace(/[^\w.-]+/g, "_") || "resume"}.pdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  async function removeResume(id: string) {
    try {
      await api(`/api/resumes/${id}`, { method: "DELETE" });
      toast.success("Resume deleted.");
      if (activeResumeId === id) setActiveResumeId(undefined);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete resume.");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Save your resume in LaTeX, preview and download as PDF, and tailor skills or bullet points for any job description.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {busy === "upload" ? <Spinner size="sm" label="Uploading…" /> : null}
          <Button
            type="primary"
            icon={<Sparkles className="h-4 w-4" />}
            disabled={resumes.length === 0}
            onClick={() => {
              setActiveResumeId(resumes.find((r) => r.isMaster)?.id ?? resumes[0]?.id);
              setView("tailor");
            }}
          >
            Tailor resume according to JD
          </Button>
          <Button
            icon={<FileCode2 className="h-4 w-4" />}
            onClick={() => {
              setActiveResumeId(undefined);
              setView("editor");
            }}
          >
            New LaTeX resume
          </Button>
          <Button
            icon={<Upload className="h-4 w-4" />}
            loading={busy === "upload"}
            onClick={() => uploadRef.current?.click()}
          >
            Upload file
          </Button>
          <input
            ref={uploadRef}
            type="file"
            accept=".tex,.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file, resumes.every((resume) => !resume.isMaster));
              event.target.value = "";
            }}
          />
        </div>
      </header>

      {loading ? (
        <ResumesSkeleton />
      ) : view === "editor" ? (
        <LatexEditorView
          resumes={resumes}
          resumeId={activeResumeId}
          onSelectId={setActiveResumeId}
          onBack={() => setView("list")}
          onTailor={(id) => {
            setActiveResumeId(id);
            setView("tailor");
          }}
          onReload={load}
        />
      ) : view === "tailor" ? (
        <TailorJdView
          resumes={resumes}
          jobs={jobs}
          initialResumeId={activeResumeId}
          onBack={() => setView("list")}
          onSaved={async () => {
            await load();
            setView("list");
          }}
        />
      ) : resumes.length === 0 ? (
        <Empty description="No resumes saved yet. Click New LaTeX resume or Upload file above to get started." />
      ) : (
        <ul className="flex flex-col gap-3">
          {resumes.map((resume) => (
            <li key={resume.id} className="rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold">{resume.label}</h2>
                    <Tag color={resume.isMaster ? "green" : "blue"}>
                      {resume.isMaster ? "Master" : `Variant v${resume.version}`}
                    </Tag>
                    <Tag>{resume.format === "latex" ? "LaTeX" : "File"}</Tag>
                  </div>
                  {resume.highlights?.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {resume.highlights.slice(0, 8).map((skill) => (
                        <Tag key={skill}>{skill}</Tag>
                      ))}
                    </div>
                  ) : null}
                  <p className="mt-2 text-sm leading-6 text-muted">{resume.excerpt}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    icon={<Download className="h-3.5 w-3.5" />}
                    loading={downloadingId === resume.id}
                    onClick={() => void downloadPdf(resume)}
                  >
                    Download
                  </Button>
                  <Button
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setActiveResumeId(resume.id);
                      setView("editor");
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    type="primary"
                    icon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setActiveResumeId(resume.id);
                      setView("tailor");
                    }}
                  >
                    Tailor according to JD
                  </Button>
                  <Button
                    danger
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => void removeResume(resume.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
