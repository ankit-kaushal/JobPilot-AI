"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button, Empty, Input, Modal, Segmented, Select, Table, Tag } from "antd";
import { ExternalLink, GripVertical, MessageSquare, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  StepCommentsDrawer,
  stageLabel,
  type TrackedApplicationItem,
} from "@/components/applications/step-comments-drawer";
import { KanbanBoardSkeleton } from "@/components/ui/loaders";
import { APPLICATION_STATUSES } from "@/config/domain";
import { api } from "@/lib/api/client";

interface ColumnDef {
  id: string;
  title: string;
  targetStatus: string;
  statuses: string[];
  accent: string;
}

const CORE_COLUMNS: ColumnDef[] = [
  {
    id: "applied",
    title: "Applied",
    targetStatus: "applied",
    statuses: ["applied"],
    accent: "border-t-blue-500",
  },
  {
    id: "shortlisted",
    title: "Shortlisted",
    targetStatus: "shortlisted",
    statuses: ["shortlisted"],
    accent: "border-t-cyan-500",
  },
  {
    id: "interview",
    title: "Interviewing",
    targetStatus: "interview",
    statuses: ["interview", "assessment"],
    accent: "border-t-amber-500",
  },
  {
    id: "offer",
    title: "Offer",
    targetStatus: "offer",
    statuses: ["offer"],
    accent: "border-t-emerald-500",
  },
  {
    id: "rejected",
    title: "Rejected",
    targetStatus: "rejected",
    statuses: ["rejected", "withdrawn"],
    accent: "border-t-rose-500",
  },
];

const SAVED_COLUMN: ColumnDef = {
  id: "saved",
  title: "Saved / Ready",
  targetStatus: "saved",
  statuses: ["discovered", "saved", "ready_to_apply"],
  accent: "border-t-slate-400",
};

const STAGE_SELECT_OPTIONS = [
  { value: "saved", label: "Saved / To Apply" },
  { value: "applied", label: "Applied" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview", label: "Interviewing" },
  { value: "assessment", label: "Assessment" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
];

export function ApplicationsBoard() {
  const [items, setItems] = useState<TrackedApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"board" | "table">("board");
  const [showSavedColumn, setShowSavedColumn] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Drag-and-drop & move-with-comment modal state
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    item: TrackedApplicationItem;
    targetStatus: string;
    targetTitle: string;
  } | null>(null);
  const [moveComment, setMoveComment] = useState("");
  const [moving, setMoving] = useState(false);

  // Step comments drawer
  const [activeCommentAppId, setActiveCommentAppId] = useState<string | null>(null);

  // Manual track job modal
  const [addOpen, setAddOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newJob, setNewJob] = useState({
    title: "",
    company: "",
    jobUrl: "",
    status: "applied",
    note: "",
  });

  const load = useCallback(async () => {
    try {
      const appList = await api<TrackedApplicationItem[]>("/api/applications");
      setItems(appList);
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

  const activeCommentApp = useMemo(
    () => items.find((item) => item.id === activeCommentAppId) ?? null,
    [items, activeCommentAppId],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const hay = [
        item.position,
        item.company,
        ...(item.comments ?? []).map((c) => c.text),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, searchQuery]);

  const savedCount = useMemo(
    () => filteredItems.filter((item) => SAVED_COLUMN.statuses.includes(item.status)).length,
    [filteredItems],
  );

  const columns = useMemo(() => {
    if (showSavedColumn && savedCount > 0) {
      return [SAVED_COLUMN, ...CORE_COLUMNS];
    }
    return CORE_COLUMNS;
  }, [showSavedColumn, savedCount]);

  async function commitMove(id: string, status: string, note?: string) {
    setMoving(true);
    try {
      const updated = await api<TrackedApplicationItem>(`/api/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note: note?.trim() || undefined }),
      });
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, ...updated } : item)),
      );
      toast.success(`Moved to ${stageLabel(status)}.`);
      setPendingMove(null);
      setMoveComment("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status.");
    } finally {
      setMoving(false);
    }
  }

  function requestMove(item: TrackedApplicationItem, targetStatus: string, targetTitle?: string) {
    if (item.status === targetStatus) return;
    setMoveComment("");
    setPendingMove({
      item,
      targetStatus,
      targetTitle: targetTitle ?? stageLabel(targetStatus),
    });
  }

  async function createTrackedJob() {
    if (!newJob.title.trim() || !newJob.company.trim()) {
      toast.error("Job title and company are required.");
      return;
    }
    setAdding(true);
    try {
      await api("/api/extension/track", {
        method: "POST",
        body: JSON.stringify({
          title: newJob.title.trim(),
          company: newJob.company.trim(),
          jobUrl: newJob.jobUrl.trim() || undefined,
          status: newJob.status,
          submitted: newJob.status === "applied",
          note: newJob.note.trim() || undefined,
          sourceLabel: "Manual Tracker",
        }),
      });
      toast.success("Application added to Kanban board.");
      setAddOpen(false);
      setNewJob({ title: "", company: "", jobUrl: "", status: "applied", note: "" });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add job.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Applications Pipeline</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Jobs you autofill or submit via the Chrome extension are tracked automatically. Drag cards across stages and add comments on any step.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<Plus className="h-4 w-4" />} type="primary" onClick={() => setAddOpen(true)}>
            Add job
          </Button>
          <Segmented
            value={view}
            onChange={(value) => setView(value as "board" | "table")}
            options={[
              { label: "Kanban", value: "board" },
              { label: "Table", value: "table" },
            ]}
          />
        </div>
      </header>

      {loading ? (
        <KanbanBoardSkeleton />
      ) : view === "board" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input
              allowClear
              placeholder="Search company, role, or step comment…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="max-w-sm"
            />
            {savedCount > 0 ? (
              <Button
                size="small"
                onClick={() => setShowSavedColumn((prev) => !prev)}
              >
                {showSavedColumn
                  ? `Hide Saved / Ready (${savedCount})`
                  : `Show Saved / Ready (${savedCount})`}
              </Button>
            ) : null}
          </div>

          <div className="flex gap-3 overflow-x-auto pb-3">
            {columns.map((col) => {
              const cards = filteredItems.filter((item) => col.statuses.includes(item.status));
              const isDropTarget = dragOverColumn === col.id;
              return (
                <section
                  key={col.id}
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (dragOverColumn !== col.id) setDragOverColumn(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverColumn === col.id) setDragOverColumn(null);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragOverColumn(null);
                    const id = event.dataTransfer.getData("text/plain") || draggingId;
                    setDraggingId(null);
                    if (!id) return;
                    const dragged = items.find((item) => item.id === id);
                    if (!dragged || col.statuses.includes(dragged.status)) return;
                    requestMove(dragged, col.targetStatus, col.title);
                  }}
                  className={`flex min-h-[420px] w-72 shrink-0 flex-col rounded-xl border border-t-4 border-border bg-surface p-3 transition-colors ${col.accent} ${
                    isDropTarget ? "ring-2 ring-accent" : ""
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold">{col.title}</h2>
                    <Tag>{cards.length}</Tag>
                  </div>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {cards.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted">
                        Drop card here
                      </div>
                    ) : null}
                    {cards.map((item) => {
                      const comments = item.comments ?? [];
                      const stepComments = comments.filter((c) => c.step === item.status);
                      const latestComment = stepComments.at(-1) ?? comments.at(-1);

                      return (
                        <article
                          key={item.id}
                          draggable
                          onDragStart={(event) => {
                            setDraggingId(item.id);
                            event.dataTransfer.setData("text/plain", item.id);
                            event.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverColumn(null);
                          }}
                          className={`rounded-lg border border-border bg-background/40 p-3 transition-shadow hover:shadow-sm ${
                            draggingId === item.id ? "opacity-50" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/applications/${item.id}`}
                                className="block truncate text-sm font-medium hover:text-accent"
                              >
                                {item.position}
                              </Link>
                              <p className="mt-0.5 truncate text-xs text-muted">{item.company}</p>
                            </div>
                            <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-muted" />
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            {item.status === "assessment" ? <Tag color="gold">Assessment</Tag> : null}
                            {item.status === "withdrawn" ? <Tag>Withdrawn</Tag> : null}
                            {item.status === "ready_to_apply" ? <Tag color="green">Ready</Tag> : null}
                            <span>
                              {item.appliedAt
                                ? `Applied ${new Date(item.appliedAt).toLocaleDateString()}`
                                : `Updated ${new Date(item.updatedAt).toLocaleDateString()}`}
                            </span>
                            {item.jobUrl ? (
                              <a
                                href={item.jobUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="ml-auto inline-flex items-center gap-0.5 font-medium text-accent hover:underline"
                              >
                                Link <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : null}
                          </div>

                          {latestComment ? (
                            <div className="mt-2.5 rounded-md border border-border bg-surface px-2.5 py-2 text-xs">
                              <p className="line-clamp-2 text-foreground/90">{latestComment.text}</p>
                            </div>
                          ) : null}

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveCommentAppId(item.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-muted hover:border-accent hover:text-accent"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              <span>{comments.length > 0 ? `${comments.length}` : "Comment"}</span>
                            </button>
                            <Select
                              size="small"
                              value={item.status}
                              onChange={(value) => requestMove(item, value)}
                              options={STAGE_SELECT_OPTIONS}
                              className="w-32"
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : items.length === 0 ? (
        <Empty description="Autofill a job with the extension or click Add job to start tracking." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <Table
            rowKey="id"
            dataSource={filteredItems}
            pagination={false}
            columns={[
              {
                title: "Role",
                dataIndex: "position",
                render: (position: string, row: TrackedApplicationItem) => (
                  <Link href={`/applications/${row.id}`} className="font-medium hover:text-accent">
                    {position}
                  </Link>
                ),
              },
              { title: "Company", dataIndex: "company" },
              {
                title: "Comments",
                key: "comments",
                render: (_: unknown, row: TrackedApplicationItem) => (
                  <Button
                    size="small"
                    icon={<MessageSquare className="h-3.5 w-3.5" />}
                    onClick={() => setActiveCommentAppId(row.id)}
                  >
                    {(row.comments ?? []).length}
                  </Button>
                ),
              },
              {
                title: "Apply",
                dataIndex: "jobUrl",
                render: (url?: string) => url ? (
                  <a href={url} target="_blank" rel="noreferrer" className="font-medium text-accent">Apply</a>
                ) : (
                  <span className="text-muted">No link</span>
                ),
              },
              {
                title: "Stage",
                dataIndex: "status",
                render: (status: string, row: TrackedApplicationItem) => (
                  <Select
                    size="small"
                    value={status}
                    onChange={(value) => requestMove(row, value)}
                    options={APPLICATION_STATUSES.map((value) => ({ value, label: stageLabel(value) }))}
                  />
                ),
              },
            ]}
          />
        </div>
      )}

      <StepCommentsDrawer
        application={activeCommentApp}
        open={Boolean(activeCommentApp)}
        onClose={() => setActiveCommentAppId(null)}
        onUpdated={() => { void load(); }}
      />

      <Modal
        title={pendingMove ? `Move to ${pendingMove.targetTitle}` : "Move stage"}
        open={Boolean(pendingMove)}
        onCancel={() => {
          setPendingMove(null);
          setMoveComment("");
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setPendingMove(null);
              setMoveComment("");
            }}
          >
            Cancel
          </Button>,
          <Button
            key="move"
            type="primary"
            loading={moving}
            onClick={() => {
              if (!pendingMove) return;
              void commitMove(pendingMove.item.id, pendingMove.targetStatus, moveComment);
            }}
          >
            {moveComment.trim() ? "Move & save comment" : "Move stage"}
          </Button>,
        ]}
      >
        {pendingMove ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              {pendingMove.item.position} · {pendingMove.item.company}
            </p>
            <Input.TextArea
              rows={3}
              autoFocus
              placeholder={`Add a comment for the ${pendingMove.targetTitle} step (optional)…`}
              value={moveComment}
              onChange={(event) => setMoveComment(event.target.value)}
            />
          </div>
        ) : null}
      </Modal>

      <Modal
        title="Track an application"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        onOk={() => void createTrackedJob()}
        confirmLoading={adding}
        okText="Add to board"
      >
        <div className="grid gap-3">
          <Input
            placeholder="Job title (e.g. Frontend Engineer)"
            value={newJob.title}
            onChange={(event) => setNewJob({ ...newJob, title: event.target.value })}
          />
          <Input
            placeholder="Company"
            value={newJob.company}
            onChange={(event) => setNewJob({ ...newJob, company: event.target.value })}
          />
          <Input
            placeholder="Job URL (https://…)"
            value={newJob.jobUrl}
            onChange={(event) => setNewJob({ ...newJob, jobUrl: event.target.value })}
          />
          <Select
            value={newJob.status}
            onChange={(status) => setNewJob({ ...newJob, status })}
            options={STAGE_SELECT_OPTIONS}
          />
          <Input.TextArea
            rows={3}
            placeholder="Initial comment for this step (optional)"
            value={newJob.note}
            onChange={(event) => setNewJob({ ...newJob, note: event.target.value })}
          />
        </div>
      </Modal>
    </div>
  );
}
