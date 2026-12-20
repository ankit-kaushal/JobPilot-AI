export interface DashboardStats {
  jobsDiscovered: number;
  relevantJobs: number;
  jobsSaved: number;
  applicationsPrepared: number;
  applicationsSubmitted: number;
  interviews: number;
  offers: number;
  rejections: number;
}

export interface RecentJob {
  id: string;
  title: string;
  company: string;
  location: string | null;
  workMode: string;
  status: string;
  sourceLabel: string;
  discoveredAt: string;
}

export interface RecentApplication {
  id: string;
  company: string;
  position: string;
  status: string;
  appliedAt: string | null;
  jobUrl: string | null;
}

export interface UpcomingFollowUp {
  id: string;
  dueAt: string;
  note: string | null;
  company: string;
  position: string;
}

export interface ActivityPoint {
  key: string;
  label: string;
  discovered: number;
  submitted: number;
}

export interface MatchBucket {
  label: string;
  count: number;
}

export interface DashboardData {
  ok: true;
  profileReady: boolean;
  greeting: string;
  greetingName: string | null;
  specialization: string | null;
  matchThreshold: number;
  stats: DashboardStats;
  recentJobs: RecentJob[];
  recentApplications: RecentApplication[];
  upcomingFollowUps: UpcomingFollowUp[];
  activity: ActivityPoint[];
  matchDistribution: MatchBucket[];
}

export interface DashboardError {
  ok: false;
  message: string;
}

export type DashboardResult = DashboardData | DashboardError;
