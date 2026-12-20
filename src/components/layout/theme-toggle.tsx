"use client";

import { Dropdown } from "antd";
import { Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import type { ThemeMode } from "@/config/domain";
import { useUiStore } from "@/hooks/use-ui-store";

const OPTIONS: Array<{ key: ThemeMode; label: string }> = [
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
  { key: "system", label: "System" },
];

const ICONS = {
  light: Sun,
  dark: Moon,
  system: Monitor,
} as const;

export function chooseTheme(
  mode: ThemeMode,
  current: ThemeMode,
  setThemeMode: (mode: ThemeMode) => void,
) {
  if (mode === current) return;
  setThemeMode(mode);
  const label = OPTIONS.find((option) => option.key === mode)?.label ?? mode;
  toast.success(`${label} theme enabled`);
}

export function ThemeToggle() {
  const themeMode = useUiStore((state) => state.themeMode);
  const setThemeMode = useUiStore((state) => state.setThemeMode);
  const Icon = ICONS[themeMode];

  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        selectable: true,
        selectedKeys: [themeMode],
        items: OPTIONS.map((option) => ({
          key: option.key,
          label: option.label,
          onClick: () => chooseTheme(option.key, themeMode, setThemeMode),
        })),
      }}
    >
      <button
        type="button"
        aria-label="Change theme"
        className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted"
      >
        <Icon className="h-[18px] w-[18px]" />
      </button>
    </Dropdown>
  );
}
