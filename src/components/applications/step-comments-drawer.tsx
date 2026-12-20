"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Drawer, Input, Select, Tag } from "antd";
import { MessageSquare, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api/client";
import { labelize } from "@/lib/utils/format";

export interface StepComment {
  id: string;
  step: string;
  text: string;
  createdAt: string;
}

export interface StepHistoryItem {
  status: string;
  at: string;
  note?: string;
}

export interface TrackedApplicationItem {
  id: string;
  company: string;
  position: string;
  status: string;
  jobUrl?: string;
  appliedAt?: string;
  followUpDate?: string;
  updatedAt: string;
  comments?: StepComment[];
  history?: StepHistoryItem[];
}

const STEP_OPTIONS = [
  { value: "saved", label: "Saved / To Apply" },
  { value: "applied", label: "Applied" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview", label: "Interviewing" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "assessment", label: "Assessment" },
  { value: "withdrawn", label: "Withdrawn" },
];

export function stageLabel(status: string): string {
  if (status === "interview") return "Interviewing";
  if (status === "saved" || status === "ready_to_apply" || status === "discovered") {
    return status === "saved" ? "Saved" : labelize(status);
  }
  return labelize(status);
}

export function StepCommentsDrawer({
  application,
  open,
  onClose,
  onUpdated,
}: {
  application: TrackedApplicationItem | null;
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [step, setStep] = useState("applied");
  const [filterStep, setFilterStep] = useState<string>("all");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (application) {
      setStep(application.status || "applied");
      setFilterStep("all");
      setText("");
    }
  }, [application]);

  if (!application) {
    return <Drawer title="Step comments" open={open} onClose={onClose} size={520} />;
  }

  const comments = application.comments ?? [];
  const history = application.history ?? [];

  const filteredComments = filterStep === "all"
    ? comments
    : comments.filter((c) => c.step === filterStep);

  async function submitComment() {
    if (!application || !text.trim()) return;
    setSaving(true);
    try {
      await api(`/api/applications/${application.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ step, text: text.trim() }),
      });
      setText("");
      toast.success("Comment saved.");
      onUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add comment.");
    } finally {
      setSaving(false);
    }
  }

  async function removeComment(commentId: string) {
    if (!application || !commentId) return;
    try {
      await api(`/api/applications/${application.id}/comments`, {
        method: "DELETE",
        body: JSON.stringify({ commentId }),
      });
      toast.success("Comment deleted.");
      onUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete comment.");
    }
  }

  const timelineSteps = ["all", "saved", "applied", "shortlisted", "interview", "offer", "rejected"];

  return (
    <Drawer
      title={
        <div className="flex flex-col gap-0.5">
          <span className="text-base font-semibold">{application.position}</span>
          <span className="text-xs font-normal text-muted">
            {application.company} · Current stage: {stageLabel(application.status)}
          </span>
        </div>
      }
      open={open}
      onClose={onClose}
      size={540}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Link href={`/applications/${application.id}`} className="font-medium text-accent hover:underline">
            Open full application →
          </Link>
          {application.jobUrl ? (
            <a
              href={application.jobUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              Job listing <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>

        <section className="rounded-xl border border-border bg-surface p-4">
          <h3 className="text-sm font-semibold">Add comment for a step</h3>
          <div className="mt-3 flex flex-col gap-3">
            <Select
              value={step}
              onChange={setStep}
              options={STEP_OPTIONS}
              className="w-full"
            />
            <Input.TextArea
              rows={3}
              placeholder="Write notes for this step (e.g. HR phone call, interview topics, salary discussion, rejection feedback)..."
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <div className="flex justify-end">
              <Button
                type="primary"
                loading={saving}
                disabled={!text.trim()}
                onClick={() => void submitComment()}
              >
                Add comment
              </Button>
            </div>
          </div>
        </section>

        <section>
          <div className="flex flex-wrap items-center gap-1.5">
            {timelineSteps.map((key) => {
              const count = key === "all"
                ? comments.length
                : comments.filter((c) => c.step === key).length;
              const active = filterStep === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterStep(key)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-surface text-muted hover:text-foreground"
                  }`}
                >
                  {key === "all" ? "All steps" : stageLabel(key)} ({count})
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            {filteredComments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted">
                No comments for this step yet.
              </p>
            ) : (
              [...filteredComments].reverse().map((comment) => (
                <div
                  key={comment.id || `${comment.step}-${comment.createdAt}`}
                  className="rounded-lg border border-border bg-surface p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Tag>{stageLabel(comment.step)}</Tag>
                      <span className="text-xs text-muted">
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {comment.id ? (
                      <button
                        type="button"
                        onClick={() => void removeComment(comment.id)}
                        className="text-muted hover:text-red-500"
                        title="Delete comment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-5">{comment.text}</p>
                </div>
              ))
            )}
          </div>
        </section>

        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <MessageSquare className="h-4 w-4 text-accent" />
            Stage timeline
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-muted">No status changes recorded yet.</p>
          ) : (
            <ul className="flex flex-col gap-2 border-l-2 border-border pl-3">
              {[...history].reverse().map((entry, idx) => (
                <li key={`${entry.status}-${entry.at}-${idx}`} className="text-xs">
                  <span className="font-semibold">{stageLabel(entry.status)}</span>
                  <span className="ml-2 text-muted">
                    {new Date(entry.at).toLocaleString()}
                  </span>
                  {entry.note ? (
                    <p className="mt-0.5 text-muted">{entry.note}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  );
}
