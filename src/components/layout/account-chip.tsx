import { io } from "next/cache";
import { connectDB } from "@/lib/mongodb/connection";
import { CandidateProfile } from "@/models/candidate-profile";
import { User } from "@/models/user";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

async function loadAccountName(): Promise<string | null> {
  await connectDB();
  const profile = await CandidateProfile.findOne().select("name").lean<{
    name?: string;
  } | null>();
  if (profile?.name) return profile.name;

  const user = await User.findOne({ role: "owner" }).select("name").lean<{
    name?: string;
  } | null>();
  return user?.name ?? null;
}

export async function AccountChip() {
  await io();
  let name = "JobPilot";
  let offline = false;

  try {
    name = (await loadAccountName()) ?? "JobPilot";
  } catch {
    offline = true;
  }

  if (offline) {
    return (
      <span className="rounded-full border border-border px-3 py-1 text-sm text-muted">
        Offline
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">
        {initials(name)}
      </span>
      <span className="max-w-32 truncate text-sm font-medium">{name}</span>
    </div>
  );
}
