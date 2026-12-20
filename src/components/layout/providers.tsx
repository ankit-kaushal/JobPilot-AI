"use client";

import { useEffect, useState } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";
import { Toaster } from "sonner";
import { themeColors } from "@/config/theme";
import { useUiStore } from "@/hooks/use-ui-store";

function resolveTheme(mode: "light" | "dark" | "system"): "light" | "dark" {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function Providers({ children }: { children: React.ReactNode }) {
  const themeMode = useUiStore((state) => state.themeMode);
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const next = resolveTheme(themeMode);
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      setResolved(next);
    };

    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [themeMode]);

  const palette = themeColors[resolved];

  return (
    <ConfigProvider
      theme={{
        algorithm:
          resolved === "dark"
            ? antdTheme.darkAlgorithm
            : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: palette.primary,
          colorText: palette.text,
          colorTextSecondary: palette.textSecondary,
          colorBorder: palette.border,
          colorBgContainer: palette.container,
          colorBgElevated: palette.elevated,
          colorBgLayout: palette.layout,
          borderRadius: 10,
          fontFamily: "var(--font-geist-sans), sans-serif",
          controlHeight: 36,
        },
      }}
    >
      {children}
      <Toaster
        theme={resolved}
        position="top-right"
        toastOptions={{
          style: {
            background: palette.container,
            color: palette.text,
            border: `1px solid ${palette.border}`,
          },
        }}
      />
    </ConfigProvider>
  );
}
