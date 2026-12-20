"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Empty, Input, Modal, Select, Table, Tag } from "antd";
import { toast } from "sonner";
import { JobsSkeleton, Spinner } from "@/components/ui/loaders";
import { api } from "@/lib/api/client";
import { labelize } from "@/lib/utils/format";

interface JobRow {
  id: string;
  title: string;
  company: string;
  location?: string;
  workMode: string;
  status: string;
  sourceLabel: string;
  requiredSkills: string[];
  applicationUrl?: string;
  matchScore?: number;
  recommendation?: string;
}

interface SyncResult {
  skipped: boolean;
  created: number;
  saved: number;
  errors: string[];
}

interface SourceRow {
  _id: string;
  name: string;
  type: string;
  lastStatus: string;
  lastError?: string;
}

const emptyJob = {
  title: "",
  company: "",
  location: "",
  workMode: "unspecified",
  employmentType: "full_time",
  requiredSkills: "",
  applicationUrl: "",
  description: "",
  salaryMin: "",
  salaryMax: "",
  expiresAt: "",
};

export function JobsBoard() {
  const router = useRouter();
  const search = useSearchParams();
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyJob);
  const [sourceDraft, setSourceDraft] = useState({ name: "", type: "rss", endpoint: "" });
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [syncNote, setSyncNote] = useState("Checking public job boards…");
  const page = Number(search.get("page") || 1);

  const load = useCallback(async () => {
    try {
      const query = search.toString();
      const [jobData, sourceData] = await Promise.all([
        api<{ items: JobRow[]; total: number }>(`/api/jobs?${query}`),
        api<SourceRow[]>("/api/sources"),
      ]);
      setJobs(jobData.items);
      setTotal(jobData.total);
      setSources(sourceData);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load().catch((error: Error) => toast.error(error.message));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const sync = useCallback(async (force = false) => {
    setSyncing(true);
    setSyncNote(force ? "Checking public job boards again…" : "Checking public job boards…");
    try {
      const result = await api<SyncResult>("/api/discover", {
        method: "POST",
        body: JSON.stringify({ force }),
      });
      const problem = result.errors.length ? ` ${result.errors[0]}` : "";
      const found = result.skipped
        ? "Boards were already checked."
        : `Added ${result.created} roles. ${result.saved} cleared the match threshold.`;
      setSyncNote(`${found}${problem}`);
      await load();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Job sync failed.";
      setSyncNote(message);
      toast.error(message);
    } finally {
      setSyncing(false);
    }
  }, [load]);

  const syncRef = useRef(sync);
  useEffect(() => {
    syncRef.current = sync;
  }, [sync]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void syncRef.current(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function updateQuery(next: Record<string, string>) {
    const params = new URLSearchParams(search.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    if (!("page" in next)) params.delete("page");
    router.push(`/jobs?${params.toString()}`);
  }

  async function createJob() {
    setBusy(true);
    try {
      const created = await api<{ _id: string }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      toast.success("Job saved.");
      setOpen(false);
      setDraft(emptyJob);
      router.push(`/jobs/${created._id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the job.");
    } finally {
      setBusy(false);
    }
  }

  async function addFeed() {
    setBusy(true);
    try {
      await api("/api/sources", { method: "POST", body: JSON.stringify(sourceDraft) });
      toast.success("Feed saved. Fetch it when you want new roles.");
      setSourceDraft({ name: "", type: "rss", endpoint: "" });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the feed.");
    } finally {
      setBusy(false);
    }
  }

  async function fetchFeed(id: string) {
    try {
      const result = await api<{ fetched: number; created: number }>(`/api/sources/${id}/fetch`, { method: "POST" });
      toast.success(`Fetched ${result.fetched}. Added ${result.created} new roles.`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Fetch failed.");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Frontend roles are pulled from Remotive, Jobicy, and Remote OK. Those boards do not accept an application from this app, so Apply opens the official listing. Roles that clear your match threshold are saved to Applications.
          </p>
          <div className="mt-2 flex items-center gap-2 text-sm text-muted">
            {syncing ? <Spinner size="sm" /> : null}
            <span>{syncNote}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="primary" loading={syncing} onClick={() => sync(true)}>Sync now</Button>
          <Button onClick={() => setOpen(true)}>Paste a listing</Button>
        </div>
      </header>

      <div className="grid gap-3 md:grid-cols-4">
        <Input
          allowClear
          placeholder="Title, company, or skill"
          defaultValue={search.get("q") ?? ""}
          onBlur={(event) => updateQuery({ q: event.target.value.trim() })}
          onPressEnter={(event) => updateQuery({ q: event.currentTarget.value.trim() })}
        />
        <Select
          allowClear
          placeholder="Status"
          value={search.get("status") || undefined}
          onChange={(value) => updateQuery({ status: value ?? "" })}
          options={["active", "expired", "closed"].map((value) => ({ value, label: labelize(value) }))}
        />
        <Select
          allowClear
          placeholder="Work mode"
          value={search.get("workMode") || undefined}
          onChange={(value) => updateQuery({ workMode: value ?? "" })}
          options={["remote", "hybrid", "onsite"].map((value) => ({ value, label: labelize(value) }))}
        />
        <Select
          value={search.get("sort") || "discoveredAt"}
          onChange={(value) => updateQuery({ sort: value === "discoveredAt" ? "" : value })}
          options={[
            { value: "discoveredAt", label: "Newest first" },
            { value: "company", label: "Company" },
          ]}
        />
      </div>

      {loading ? (
        <JobsSkeleton />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <Table
            rowKey="id"
            loading={syncing && jobs.length === 0}
            dataSource={jobs}
          pagination={{
            current: page,
            pageSize: 20,
            total,
            showSizeChanger: false,
            onChange: (next) => updateQuery({ page: next === 1 ? "" : String(next) }),
          }}
          locale={{ emptyText: <Empty description="No jobs match these filters." /> }}
          columns={[
            {
              title: "Role",
              dataIndex: "title",
              render: (title: string, row: JobRow) => (
                <Link href={`/jobs/${row.id}`} className="font-medium hover:text-accent">{title}</Link>
              ),
            },
            { title: "Company", dataIndex: "company" },
            { title: "Location", dataIndex: "location", render: (value?: string) => value || "—" },
            { title: "Mode", dataIndex: "workMode", render: (value: string) => <Tag>{labelize(value)}</Tag> },
            { title: "Status", dataIndex: "status", render: (value: string) => <Tag>{labelize(value)}</Tag> },
            {
              title: "Match",
              dataIndex: "matchScore",
              render: (value?: number) => value == null ? "—" : <Tag>{value}</Tag>,
            },
            { title: "Source", dataIndex: "sourceLabel" },
            {
              title: "Apply",
              dataIndex: "applicationUrl",
              render: (url?: string) => url ? (
                <a href={url} target="_blank" rel="noreferrer" className="font-medium text-accent">Apply</a>
              ) : (
                <span className="text-muted">No link</span>
              ),
            },
          ]}
        />
        </div>
      )}

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">Apply links</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {jobs.length === 0 ? <li className="text-sm text-muted">Synced roles show their official listing here.</li> : null}
          {jobs.map((job) => (
            <li key={job.id} className="text-sm">
              {job.applicationUrl ? (
                <a href={job.applicationUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                  {job.title} · {job.company}
                </a>
              ) : (
                <span>{job.title} · {job.company} — no public link</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">Feeds</h2>
        <p className="mt-1 text-sm text-muted">The boards above sync on their own. Add another public JSON or RSS URL here if you want one.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <Input placeholder="Feed name" value={sourceDraft.name} onChange={(event) => setSourceDraft({ ...sourceDraft, name: event.target.value })} />
          <Select
            value={sourceDraft.type}
            onChange={(type) => setSourceDraft({ ...sourceDraft, type })}
            options={[{ value: "rss", label: "RSS" }, { value: "public_api", label: "Public JSON API" }]}
          />
          <Input placeholder="https://…" value={sourceDraft.endpoint} onChange={(event) => setSourceDraft({ ...sourceDraft, endpoint: event.target.value })} />
          <Button onClick={addFeed} loading={busy}>Save feed</Button>
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {sources.length === 0 ? <li className="text-sm text-muted">No feeds yet.</li> : null}
          {sources.map((source) => (
            <li key={source._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
              <span className="text-sm">{source.name} · {labelize(source.type)} · {source.lastStatus}{source.lastError ? ` · ${source.lastError}` : ""}</span>
              <Button size="small" onClick={() => fetchFeed(source._id)}>Fetch</Button>
            </li>
          ))}
        </ul>
      </section>

      <Modal title="Paste a listing" open={open} onCancel={() => setOpen(false)} onOk={createJob} confirmLoading={busy} okText="Save">
        <div className="grid gap-3">
          <Input placeholder="Title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          <Input placeholder="Company" value={draft.company} onChange={(event) => setDraft({ ...draft, company: event.target.value })} />
          <Input placeholder="Location" value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} />
          <Input placeholder="Skills, comma separated" value={draft.requiredSkills} onChange={(event) => setDraft({ ...draft, requiredSkills: event.target.value })} />
          <Input placeholder="Application URL" value={draft.applicationUrl} onChange={(event) => setDraft({ ...draft, applicationUrl: event.target.value })} />
          <Input.TextArea rows={6} placeholder="Paste the job description" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        </div>
      </Modal>
    </div>
  );
}
