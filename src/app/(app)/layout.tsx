import { Suspense } from "react";
import { AccountChip } from "@/components/layout/account-chip";
import { AppShell } from "@/components/layout/app-shell";

function AccountFallback() {
  return <div className="h-9 w-28 animate-pulse rounded-full bg-border" />;
}

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell
      userSlot={
        <Suspense fallback={<AccountFallback />}>
          <AccountChip />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
