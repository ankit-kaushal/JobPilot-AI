"use client";

import { Segmented } from "antd";
import type { ThemeMode } from "@/config/domain";
import { chooseTheme } from "@/components/layout/theme-toggle";
import { useUiStore } from "@/hooks/use-ui-store";

const OPTIONS: Array<{ label: string; value: ThemeMode }> = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "System", value: "system" },
];

export function ThemeSettings() {
  const themeMode = useUiStore((state) => state.themeMode);
  const setThemeMode = useUiStore((state) => state.setThemeMode);

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-base font-semibold">Appearance</h2>
      <p className="mt-1 text-sm text-muted">
        The choice is saved in this browser and applied across the workspace.
      </p>
      <div className="mt-4">
        <Segmented
          options={OPTIONS}
          value={themeMode}
          onChange={(value) =>
            chooseTheme(value as ThemeMode, themeMode, setThemeMode)
          }
          aria-label="Theme"
        />
      </div>
    </section>
  );
}
