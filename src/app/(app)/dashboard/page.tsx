import { Suspense } from "react";
import type { Metadata } from "next";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getDashboardData } from "@/services/dashboard/get-dashboard-data";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  const result = await getDashboardData();
  return <DashboardView result={result} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
