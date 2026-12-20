import { APP_TIME_ZONE } from "@/config/domain";

export function formatDayKey(
  date: Date,
  timeZone = APP_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function startOfWeekKey(dayKey: string): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  const weekday = utc.getUTCDay();
  const offset = (weekday + 6) % 7;
  utc.setUTCDate(utc.getUTCDate() - offset);
  return utc.toISOString().slice(0, 10);
}

export function recentWeekKeys(
  count: number,
  now = new Date(),
  timeZone = APP_TIME_ZONE,
): string[] {
  const current = startOfWeekKey(formatDayKey(now, timeZone));
  const [year, month, day] = current.split("-").map(Number);
  const monday = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  const keys: string[] = [];

  for (let index = count - 1; index >= 0; index -= 1) {
    const next = new Date(monday);
    next.setUTCDate(monday.getUTCDate() - index * 7);
    keys.push(next.toISOString().slice(0, 10));
  }

  return keys;
}

export function formatWeekLabel(dayKey: string): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1)));
}

export function greetingFor(date: Date, timeZone = APP_TIME_ZONE): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone,
    }).format(date),
  );

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatDisplayDate(
  iso: string,
  timeZone = APP_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(iso));
}
