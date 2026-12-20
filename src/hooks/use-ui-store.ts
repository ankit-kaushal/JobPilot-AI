"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ThemeMode } from "@/config/domain";

interface UiState {
  themeMode: ThemeMode;
  sidebarCollapsed: boolean;
  setThemeMode: (themeMode: ThemeMode) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      themeMode: "system",
      sidebarCollapsed: false,
      setThemeMode: (themeMode) => set({ themeMode }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
    }),
    { name: "jobpilot-ui" },
  ),
);
