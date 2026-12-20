import { Suspense } from "react";
import type { Metadata } from "next";
import { JobsBoard } from "@/components/jobs/jobs-board";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading jobs…</p>}>
      <JobsBoard />
    </Suspense>
  );
}
