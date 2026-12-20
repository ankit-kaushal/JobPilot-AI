import { Loader2 } from "lucide-react";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-border/80 ${className}`} />;
}

export function Spinner({
  size = "md",
  label,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}) {
  const iconSize =
    size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-6 w-6" : "h-4 w-4";

  return (
    <span className={`inline-flex items-center gap-2 text-muted ${className}`}>
      <Loader2 className={`${iconSize} animate-spin text-accent`} />
      {label ? <span className="text-xs">{label}</span> : null}
    </span>
  );
}

export function ResumesSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5"
        >
          <div className="flex flex-1 flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <SkeletonBlock className="h-5 w-48" />
              <SkeletonBlock className="h-5 w-16" />
              <SkeletonBlock className="h-5 w-14" />
            </div>
            <SkeletonBlock className="h-4 w-full max-w-xl" />
            <SkeletonBlock className="h-4 w-3/4 max-w-md" />
          </div>
          <div className="flex gap-2">
            <SkeletonBlock className="h-8 w-24" />
            <SkeletonBlock className="h-8 w-20" />
            <SkeletonBlock className="h-8 w-36" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function KanbanBoardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <SkeletonBlock className="h-9 w-80 max-w-full" />
      <div className="flex gap-3 overflow-x-auto pb-3">
        {Array.from({ length: 5 }, (_, col) => (
          <div
            key={col}
            className="flex min-h-[420px] w-72 shrink-0 flex-col gap-3 rounded-xl border border-border bg-surface p-3"
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-5 w-24" />
              <SkeletonBlock className="h-5 w-8" />
            </div>
            {Array.from({ length: 3 - (col % 2) }, (_, card) => (
              <div
                key={card}
                className="flex flex-col gap-2 rounded-lg border border-border p-3"
              >
                <SkeletonBlock className="h-4 w-44" />
                <SkeletonBlock className="h-3 w-28" />
                <SkeletonBlock className="mt-1 h-10 w-full" />
                <div className="mt-1 flex items-center justify-between">
                  <SkeletonBlock className="h-6 w-20" />
                  <SkeletonBlock className="h-6 w-28" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function JobsSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2.5">
          <SkeletonBlock className="h-8 w-32" />
          <SkeletonBlock className="h-4 w-96 max-w-full" />
          <SkeletonBlock className="h-4 w-56" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-9 w-28" />
          <SkeletonBlock className="h-9 w-32" />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <SkeletonBlock key={i} className="h-9" />
        ))}
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonBlock key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="space-y-2.5">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-8 w-72 max-w-full" />
        <SkeletonBlock className="h-4 w-48" />
        <div className="flex gap-2 pt-1">
          <SkeletonBlock className="h-6 w-20" />
          <SkeletonBlock className="h-6 w-20" />
          <SkeletonBlock className="h-6 w-24" />
        </div>
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5"
        >
          <SkeletonBlock className="h-5 w-40" />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      ))}
    </div>
  );
}

export function ProfileSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5"
        >
          <SkeletonBlock className="h-5 w-36" />
          <div className="grid gap-3 md:grid-cols-2">
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PdfPreviewSkeleton({ message }: { message?: string }) {
  return (
    <div className="relative flex h-[540px] flex-col gap-3 overflow-hidden rounded-lg border border-border bg-background/60 p-6">
      <SkeletonBlock className="mx-auto h-6 w-48" />
      <SkeletonBlock className="mx-auto h-3 w-72 max-w-full" />
      <SkeletonBlock className="mt-3 h-4 w-28" />
      <SkeletonBlock className="h-14 w-full" />
      <SkeletonBlock className="mt-2 h-4 w-24" />
      <SkeletonBlock className="h-3 w-full" />
      <SkeletonBlock className="h-3 w-11/12" />
      <SkeletonBlock className="mt-2 h-4 w-32" />
      <SkeletonBlock className="h-20 w-full" />
      <SkeletonBlock className="h-20 w-full" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/55 backdrop-blur-[1px]">
        <Spinner size="lg" />
        {message ? <p className="max-w-xs text-center text-xs text-muted">{message}</p> : null}
      </div>
    </div>
  );
}
