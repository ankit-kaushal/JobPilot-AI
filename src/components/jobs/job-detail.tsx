"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Tag } from "antd";
import { toast } from "sonner";
import { DetailSkeleton, Spinner } from "@/components/ui/loaders";
import { api } from "@/lib/api/client";
import { labelize } from "@/lib/utils/format";

interface JobRecord {
  id: string;
  title: string;
  company: string;
  location?: string;
  workMode: string;
  employmentType: string;
  description: string;
  requiredSkills: string[];
  applicationUrl?: string;
  sourceLabel: string;
  status: string;
  salary?: { min?: number; max?: number; currency?: string };
  experienceMin?: number;
  experienceMax?: number;
}

interface Analysis {
  matchScore: number;
  skillMatch: number;
  experienceMatch: number;
  locationMatch: number;
  seniorityMatch: number;
  recommendation: string;
  reason: string;
  matchingSkills: string[];
  missingSkills: string[];
  reasonsToApply?: string[];
  concerns?: string[];
  eligibility?: string;
}

interface Breakdown {
  summary: string;
  seniority: string;
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
}

export function JobDetail({ id }: { id: string }) {
  const router = useRouter();
  const [job, setJob] = useState<JobRecord | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const data = await api<{ job: JobRecord; analysis: Analysis | null }>(`/api/jobs/${id}`);
    setJob(data.job);
    setDescription(data.job.description ?? "");
    setAnalysis(data.analysis);
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load().catch((error: Error) => toast.error(error.message));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function act(name: string, work: () => Promise<void>) {
    setBusy(name);
    try {
      await work();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy("");
    }
  }

  if (!job) return <DetailSkeleton />;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <Link href="/jobs" className="text-sm text-muted hover:text-accent">Jobs</Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{job.title}</h1>
        <p className="mt-1 text-sm text-muted">{job.company}{job.location ? ` · ${job.location}` : ""} · {job.sourceLabel}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Tag>{labelize(job.workMode)}</Tag>
          <Tag>{labelize(job.employmentType)}</Tag>
          <Tag>{labelize(job.status)}</Tag>
          {job.requiredSkills.map((skill) => <Tag key={skill}>{skill}</Tag>)}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button loading={busy === "analyze"} onClick={() => act("analyze", async () => {
          setBreakdown(await api<Breakdown>(`/api/jobs/${id}/analyze`, { method: "POST" }));
          toast.success("Description analyzed.");
        })}>Analyze</Button>
        <Button type="primary" loading={busy === "match"} onClick={() => act("match", async () => {
          const saved = await api<Analysis>(`/api/jobs/${id}/match`, { method: "POST" });
          setAnalysis(saved);
          toast.success(`Match saved at ${saved.matchScore}.`);
        })}>Match to profile</Button>
        <Button loading={busy === "save"} onClick={() => act("save", async () => {
          const application = await api<{ _id: string }>("/api/applications", {
            method: "POST",
            body: JSON.stringify({ jobId: id }),
          });
          router.push(`/applications/${application._id}`);
        })}>Track application</Button>
        <Button onClick={() => setEditing((value) => !value)}>Edit description</Button>
        {job.applicationUrl ? <a className="inline-flex items-center text-sm font-medium text-accent" href={job.applicationUrl} target="_blank" rel="noreferrer">Apply</a> : <span className="text-sm text-muted">No public apply link</span>}
        <Button danger loading={busy === "delete"} onClick={() => act("delete", async () => {
          await api(`/api/jobs/${id}`, { method: "DELETE" });
          router.push("/jobs");
        })}>Delete</Button>
        {busy === "analyze" || busy === "match" ? (
          <Spinner size="sm" label={busy === "analyze" ? "Analyzing description…" : "Scoring profile match…"} />
        ) : null}
      </div>

      {editing ? (
        <div className="flex flex-col gap-3">
          <Input.TextArea rows={10} value={description} onChange={(event) => setDescription(event.target.value)} />
          <Button type="primary" loading={busy === "update"} onClick={() => act("update", async () => {
            await api(`/api/jobs/${id}`, { method: "PATCH", body: JSON.stringify({ ...job, description, requiredSkills: job.requiredSkills.join(", ") }) });
            setEditing(false);
            toast.success("Job updated.");
            await load();
          })}>Save description</Button>
        </div>
      ) : (
        <section className="whitespace-pre-wrap rounded-xl border border-border bg-surface p-5 text-sm leading-6">
          {job.description || "No description yet. Paste one before running AI."}
        </section>
      )}

      {breakdown ? (
        <section className="rounded-xl border border-border bg-surface p-5 text-sm leading-6">
          <h2 className="font-semibold">Description breakdown</h2>
          <p className="mt-2">{breakdown.summary}</p>
          <p className="mt-2 text-muted">Seniority: {breakdown.seniority}</p>
          <p className="mt-2">Required: {breakdown.requiredSkills.join(", ") || "None listed"}</p>
          <p className="mt-2">Preferred: {breakdown.preferredSkills.join(", ") || "None listed"}</p>
        </section>
      ) : null}

      {analysis ? (
        <section className="rounded-xl border border-border bg-surface p-5 text-sm leading-6">
          <h2 className="font-semibold">{analysis.recommendation} · {analysis.matchScore}</h2>
          <p className="mt-2">{analysis.reason}</p>
          <p className="mt-2 text-muted">Skills {analysis.skillMatch} · Experience {analysis.experienceMatch} · Location {analysis.locationMatch} · Seniority {analysis.seniorityMatch}</p>
          <p className="mt-2">Matching: {analysis.matchingSkills.join(", ") || "None"}</p>
          <p className="mt-2">Missing: {analysis.missingSkills.join(", ") || "None"}</p>
          {analysis.concerns?.length ? <p className="mt-2">Concerns: {analysis.concerns.join(" ")}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
