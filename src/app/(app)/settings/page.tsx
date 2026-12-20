import type { Metadata } from "next";
import { ThemeSettings } from "@/components/layout/theme-settings";
import { AiStatus } from "@/components/settings/ai-status";
import { ProfileSettings } from "@/components/settings/profile-settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Profile, search preferences, theme, and the server AI status. Provider keys stay in the environment.
        </p>
      </header>
      <ProfileSettings />
      <ThemeSettings />
      <AiStatus />
    </div>
  );
}
