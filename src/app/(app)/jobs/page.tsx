import { Suspense } from "react";
import type { Metadata } from "next";
import { JobsBoard } from "@/components/jobs/jobs-board";
import { JobsSkeleton } from "@/components/ui/loaders";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return (
    <Suspense fallback={<JobsSkeleton />}>
      <JobsBoard />
    </Suspense>
  );
}
