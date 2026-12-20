"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { MobileNav } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function Topbar({ userSlot }: { userSlot: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        className="grid h-9 w-9 place-items-center rounded-lg border border-border md:hidden"
        aria-label="Open navigation"
        onClick={() => setOpen(true)}
      >
        <Menu className="h-[18px] w-[18px]" />
      </button>
      <p className="hidden text-sm text-muted md:block">Personal job search workspace</p>
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        {userSlot}
      </div>
      <MobileNav open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
