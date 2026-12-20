"use client";

import Link from "next/link";
import { Card, Empty, Tag } from "antd";
import {
  Award,
  Bookmark,
  Briefcase,
  CalendarDays,
  CircleX,
  Clock3,
  FileCheck,
  FileText,
  Send,
  Settings,
  Target,
  type LucideIcon,
} from "lucide-react";
import { ActivityChart } from "@/components/dashboard/activity-chart";
import { MatchChart } from "@/components/dashboard/match-chart";
import { formatDisplayDate } from "@/lib/utils/dates";
import { labelize } from "@/lib/utils/format";
import type { DashboardResult, DashboardStats } from "@/types/dashboard";

const cardStyle = {
  background: "var(--surface)",
  borderColor: "var(--border)",
  boxShadow: "none",
};

const STAT_ITEMS: Array<{
  key: keyof DashboardStats;
  label: string;
  hint: string;
  icon: LucideIcon;
}> = [
  {
    key: "jobsDiscovered",
    label: "Jobs discovered",
    hint: "Every role stored so far",
    icon: Briefcase,
  },
  {
    key: "relevantJobs",
    label: "Relevant jobs",
    hint: "Active roles at or above the match threshold",
    icon: Target,
  },
  {
    key: "jobsSaved",
    label: "Jobs saved",
    hint: "Applications marked saved",
    icon: Bookmark,
  },
  {
    key: "applicationsPrepared",
    label: "Applications prepared",
    hint: "Ready to apply",
    icon: FileCheck,
  },
  {
    key: "applicationsSubmitted",
    label: "Applications submitted",
    hint: "Sent, including later stages",
    icon: Send,
  },
  {
    key: "interviews",
    label: "Interviews",
    hint: "Currently in the interview stage",
    icon: CalendarDays,
  },
  {
    key: "offers",
    label: "Offers",
    hint: "Applications with an offer",
    icon: Award,
  },
  {
    key: "rejections",
    label: "Rejections",
    hint: "Applications marked rejected",
    icon: CircleX,
  },
];

const ACTIONS = [
  { href: "/jobs", label: "Review jobs", detail: "Search, filters, and saved roles", icon: Briefcase },
  {
    href: "/applications",
    label: "Applications board",
    detail: "Track stages and step comments",
    icon: Send,
  },
  { href: "/resumes", label: "Resumes", detail: "Upload, tailor, and export", icon: FileText },
  { href: "/settings", label: "Preferences", detail: "Profile and match rules", icon: Settings },
];

export function DashboardView({ result }: { result: DashboardResult }) {
  if (!result.ok) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <Card style={cardStyle} styles={{ body: { padding: 24 } }}>
          <h1 className="text-xl font-semibold">Database unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{result.message}</p>
          <p className="mt-4 text-sm leading-6 text-muted">
            Set <code>MONGODB_URI</code> or <code>DB_USERNAME</code>,{" "}
            <code>DB_PASSWORD</code>, <code>DB_CLUSTER</code>, and <code>DB_NAME</code>{" "}
            in <code>.env</code>, then restart the dev server.
          </p>
        </Card>
      </div>
    );
  }

  const hasActivity = result.activity.some(
    (point) => point.discovered > 0 || point.submitted > 0,
  );
  const hasMatches = result.matchDistribution.some((bucket) => bucket.count > 0);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header>
        <p className="text-sm text-muted">{result.greeting}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {result.profileReady
            ? `${result.specialization ?? "Your profile"} is loaded. Counts, charts, and lists are queried from MongoDB. Relevant jobs use a ${result.matchThreshold}% match threshold.`
            : "MongoDB is connected. No candidate profile is stored yet. Run npm run seed to load the initial profile. Job counts stay at zero until roles are added."}
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Pipeline summary">
        {STAT_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.key}
              style={cardStyle}
              styles={{ body: { padding: 16 } }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-muted">{item.label}</p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
                    {result.stats[item.key]}
                  </p>
                </div>
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent-soft text-accent">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted">{item.hint}</p>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Quick actions">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 transition-colors hover:border-accent"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent-soft text-accent">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span>
                <span className="block text-sm font-medium">{action.label}</span>
                <span className="block text-xs text-muted">{action.detail}</span>
              </span>
            </Link>
          );
        })}
      </section>

      <section className="grid gap-4 xl:grid-cols-5">
        <Card
          className="xl:col-span-3"
          style={cardStyle}
          title="Application activity"
          styles={{ header: { borderColor: "var(--border)" }, body: { padding: 16 } }}
        >
          <p className="mb-3 text-sm text-muted">Jobs discovered and applications submitted, by week.</p>
          {hasActivity ? (
            <ActivityChart data={result.activity} />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No discovery or submission activity in the last 8 weeks."
            />
          )}
        </Card>
        <Card
          className="xl:col-span-2"
          style={cardStyle}
          title="Match distribution"
          styles={{ header: { borderColor: "var(--border)" }, body: { padding: 16 } }}
        >
          <p className="mb-3 text-sm text-muted">How analyzed roles spread across match scores.</p>
          {hasMatches ? (
            <MatchChart data={result.matchDistribution} />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Match scores appear after job analysis."
            />
          )}
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card
          style={cardStyle}
          title="Recent discoveries"
          styles={{ header: { borderColor: "var(--border)" } }}
        >
          {result.recentJobs.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No jobs have been stored yet."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {result.recentJobs.map((job) => (
                <li key={job.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                  <Link href={`/jobs/${job.id}`} className="text-sm font-medium hover:text-accent">
                    {job.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted">
                    {job.company}
                    {job.location ? ` · ${job.location}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Tag>{labelize(job.workMode)}</Tag>
                    <Tag>{job.sourceLabel}</Tag>
                    <span className="text-xs text-muted">
                      {formatDisplayDate(job.discoveredAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          style={cardStyle}
          title="Recently applied"
          styles={{ header: { borderColor: "var(--border)" } }}
        >
          {result.recentApplications.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No submitted applications yet."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {result.recentApplications.map((application) => (
                <li key={application.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                  <Link href={`/applications/${application.id}`} className="text-sm font-medium hover:text-accent">
                    {application.position}
                  </Link>
                  <p className="mt-1 text-sm text-muted">{application.company}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Tag>{labelize(application.status)}</Tag>
                    {application.appliedAt ? (
                      <span className="text-xs text-muted">
                        {formatDisplayDate(application.appliedAt)}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          style={cardStyle}
          title="Upcoming follow-ups"
          styles={{ header: { borderColor: "var(--border)" } }}
        >
          {result.upcomingFollowUps.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No pending follow-ups."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {result.upcomingFollowUps.map((followUp) => (
                <li key={followUp.id} className="flex gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <p className="text-sm font-medium">
                      {followUp.position ? `${followUp.position} · ` : ""}
                      {followUp.company}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Due {formatDisplayDate(followUp.dueAt)}
                    </p>
                    {followUp.note ? (
                      <p className="mt-1 text-sm text-muted">{followUp.note}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
