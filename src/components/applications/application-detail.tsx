"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button, Input, Select, Tag } from "antd";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { stageLabel, type StepComment, type StepHistoryItem } from "@/components/applications/step-comments-drawer";
import { DetailSkeleton } from "@/components/ui/loaders";
import { APPLICATION_STATUSES } from "@/config/domain";
import { api } from "@/lib/api/client";
import { labelize } from "@/lib/utils/format";

interface Detail {
  application: {
    id: string;
    company: string;
    position: string;
    status: string;
    jobUrl?: string;
    job: string;
    notes?: string;
    coverLetter?: { body?: string };
    screeningAnswers: Array<{ question: string; answer: string; confidence?: string }>;
    recruiter?: { name?: string; email?: string; phone?: string };
    resume?: string;
    comments?: StepComment[];
    history?: StepHistoryItem[];
  };
  followUps: Array<{ _id: string; dueAt: string; note?: string; status: string }>;
}

interface ResumeOption {
  id: string;
  label: string;
}

export function ApplicationDetail({ id }: { id: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [notes, setNotes] = useState("");
  const [letter, setLetter] = useState("");
  const [questions, setQuestions] = useState("");
  const [followUp, setFollowUp] = useState({ dueAt: "", note: "" });
  const [recruiter, setRecruiter] = useState({ name: "", email: "", phone: "" });
  const [commentStep, setCommentStep] = useState("applied");
  const [commentText, setCommentText] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const [data, resumeList] = await Promise.all([
      api<Detail>(`/api/applications/${id}`),
      api<ResumeOption[]>("/api/resumes"),
    ]);
    setDetail(data);
    setResumes(resumeList);
    setNotes(data.application.notes ?? "");
    setLetter(data.application.coverLetter?.body ?? "");
    setCommentStep(data.application.status);
    setQuestions((data.application.screeningAnswers ?? []).map((item) => item.question).join("\n"));
    setRecruiter({
      name: data.application.recruiter?.name ?? "",
      email: data.application.recruiter?.email ?? "",
      phone: data.application.recruiter?.phone ?? "",
    });
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load().catch((error: Error) => toast.error(error.message));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function act(name: string, work: () => Promise<void>, success?: string) {
    setBusy(name);
    try {
      await work();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy("");
    }
  }

  if (!detail) return <DetailSkeleton />;
  const application = detail.application;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <Link href="/applications" className="text-sm text-muted hover:text-accent">Applications</Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{application.position}</h1>
        <p className="mt-1 text-sm text-muted">{application.company}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Select
            value={application.status}
            onChange={(status) => act("status", async () => {
              await api(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
              await load();
            }, "Status updated.")}
            options={APPLICATION_STATUSES.map((value) => ({ value, label: labelize(value) }))}
          />
          <Link href={`/jobs/${application.job}`} className="text-sm text-accent">View job</Link>
          {application.jobUrl ? <a className="text-sm font-medium text-accent" href={application.jobUrl} target="_blank" rel="noreferrer">Apply</a> : <span className="text-sm text-muted">No public apply link</span>}
        </div>
      </header>

      <section className="grid gap-3 rounded-xl border border-border bg-surface p-5 md:grid-cols-2">
        <Input placeholder="Recruiter name" value={recruiter.name} onChange={(event) => setRecruiter({ ...recruiter, name: event.target.value })} />
        <Input placeholder="Recruiter email" value={recruiter.email} onChange={(event) => setRecruiter({ ...recruiter, email: event.target.value })} />
        <Input placeholder="Recruiter phone" value={recruiter.phone} onChange={(event) => setRecruiter({ ...recruiter, phone: event.target.value })} />
        <Select
          allowClear
          placeholder="Resume"
          value={application.resume}
          options={resumes.map((resume) => ({ value: resume.id, label: resume.label }))}
          onChange={(resumeId) => act("resume", async () => {
            await api(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify({ resumeId: resumeId ?? null }) });
            await load();
          })}
        />
        <div className="md:col-span-2">
          <Input.TextArea rows={4} placeholder="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
          <Button className="mt-3" loading={busy === "notes"} onClick={() => act("notes", async () => {
            await api(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify({ notes, recruiter }) });
          }, "Notes saved.")}>Save notes and recruiter</Button>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Cover letter</h2>
          <div className="flex gap-2">
            <Button loading={busy === "letter"} onClick={() => act("letter", async () => {
              const draft = await api<{ body: string }>(`/api/applications/${id}/cover-letter`, { method: "POST" });
              setLetter(draft.body);
            }, "Draft ready. Review it before you use it.")}>Draft with AI</Button>
            <Button onClick={() => act("copy", async () => {
              await navigator.clipboard.writeText(letter);
            }, "Copied.")}>Copy</Button>
          </div>
        </div>
        <Input.TextArea className="mt-3" rows={10} value={letter} onChange={(event) => setLetter(event.target.value)} />
        <Button className="mt-3" type="primary" loading={busy === "save-letter"} onClick={() => act("save-letter", async () => {
          await api(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify({ coverLetter: letter }) });
        }, "Cover letter saved.")}>Save letter</Button>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Screening answers</h2>
        <p className="mt-1 text-sm text-muted">One question per line. Answers stay here until you approve a submission.</p>
        <Input.TextArea className="mt-3" rows={5} value={questions} onChange={(event) => setQuestions(event.target.value)} />
        <Button className="mt-3" loading={busy === "screen"} onClick={() => act("screen", async () => {
          await api(`/api/applications/${id}/screening`, {
            method: "POST",
            body: JSON.stringify({ questions: questions.split("\n") }),
          });
          await load();
        }, "Answers drafted for review.")}>Draft answers</Button>
        <ul className="mt-4 flex flex-col gap-3">
          {(application.screeningAnswers ?? []).map((item) => (
            <li key={item.question}>
              <p className="text-sm font-medium">{item.question}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{item.answer}</p>
              <p className="mt-1 text-xs text-muted">Confidence: {item.confidence}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Step comments &amp; timeline</h2>
        <p className="mt-1 text-sm text-muted">Record feedback or notes for each stage of this application.</p>
        <div className="mt-3 grid gap-3">
          <Select
            value={commentStep}
            onChange={setCommentStep}
            options={APPLICATION_STATUSES.map((value) => ({ value, label: stageLabel(value) }))}
          />
          <Input.TextArea
            rows={3}
            placeholder="Write a comment for this step…"
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
          />
          <div>
            <Button
              type="primary"
              loading={busy === "comment"}
              disabled={!commentText.trim()}
              onClick={() => act("comment", async () => {
                await api(`/api/applications/${id}/comments`, {
                  method: "POST",
                  body: JSON.stringify({ step: commentStep, text: commentText.trim() }),
                });
                setCommentText("");
                await load();
              }, "Comment added.")}
            >
              Add step comment
            </Button>
          </div>
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {(application.comments ?? []).length === 0 ? (
            <li className="text-sm text-muted">No step comments yet.</li>
          ) : (
            [...(application.comments ?? [])].reverse().map((item) => (
              <li key={item.id || `${item.step}-${item.createdAt}`} className="rounded-lg border border-border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tag>{stageLabel(item.step)}</Tag>
                    <span className="text-xs text-muted">{new Date(item.createdAt).toLocaleString()}</span>
                  </div>
                  {item.id ? (
                    <button
                      type="button"
                      className="text-muted hover:text-red-500"
                      onClick={() => act(`del-${item.id}`, async () => {
                        await api(`/api/applications/${id}/comments`, {
                          method: "DELETE",
                          body: JSON.stringify({ commentId: item.id }),
                        });
                        await load();
                      }, "Comment deleted.")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                <p className="mt-1.5 whitespace-pre-wrap">{item.text}</p>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Follow-ups</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Input type="date" value={followUp.dueAt} onChange={(event) => setFollowUp({ ...followUp, dueAt: event.target.value })} />
          <Input placeholder="Note" value={followUp.note} onChange={(event) => setFollowUp({ ...followUp, note: event.target.value })} />
          <Button loading={busy === "follow"} onClick={() => act("follow", async () => {
            await api(`/api/applications/${id}/follow-up`, { method: "POST", body: JSON.stringify(followUp) });
            setFollowUp({ dueAt: "", note: "" });
            await load();
          }, "Follow-up added.")}>Add follow-up</Button>
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {detail.followUps.map((item) => (
            <li key={item._id} className="flex items-center justify-between gap-3 text-sm">
              <span>{new Date(item.dueAt).toLocaleDateString()} · {item.note || "Follow up"} · {item.status}</span>
              {item.status !== "done" ? (
                <Button size="small" onClick={() => act(`done-${item._id}`, async () => {
                  await api(`/api/follow-ups/${item._id}`, { method: "PATCH" });
                  await load();
                })}>Done</Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Send it</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          The resume, cover letter, and answers on this page are ready to copy. Open the listing and send it there, then set the status to Applied.
        </p>
      </section>
    </div>
  );
}
