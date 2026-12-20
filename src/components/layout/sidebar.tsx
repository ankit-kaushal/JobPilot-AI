"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Drawer } from "antd";
import { PanelLeftClose, PanelLeftOpen, Radar } from "lucide-react";
import { NAV_ITEMS } from "@/config/navigation";
import { useUiStore } from "@/hooks/use-ui-store";

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.label : undefined}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={`flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              collapsed ? "justify-center" : "gap-3"
            } ${
              active
                ? "bg-accent-soft text-accent"
                : "text-foreground hover:bg-surface-muted"
            }`}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
            <span className={collapsed ? "sr-only" : "truncate"}>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  return (
    <aside
      className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 md:flex ${
        collapsed ? "w-[76px]" : "w-[248px]"
      }`}
    >
      <div className={`flex items-center gap-3 px-4 py-5 ${collapsed ? "justify-center" : ""}`}>
        <Link href="/dashboard" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
          <Radar className="h-[18px] w-[18px]" />
          <span className="sr-only">JobPilot AI</span>
        </Link>
        {collapsed ? null : (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">JobPilot AI</p>
            <p className="truncate text-xs text-muted">Personal workspace</p>
          </div>
        )}
      </div>
      <div className="flex-1 px-3">
        <SidebarNav collapsed={collapsed} />
      </div>
      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-muted hover:text-foreground"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-[18px] w-[18px]" />
          ) : (
            <>
              <PanelLeftClose className="h-[18px] w-[18px]" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

export function MobileNav({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="left"
      size={280}
      title="JobPilot AI"
      styles={{ body: { padding: 12 } }}
    >
      <SidebarNav onNavigate={onClose} />
    </Drawer>
  );
}
