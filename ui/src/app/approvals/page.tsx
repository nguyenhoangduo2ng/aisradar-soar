"use client";

import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { ApprovalsPage } from "@/components/approvals-page";

export default function ApprovalsRoute() {
  return (
    <AuthGate>
      <AppShell>
        <ApprovalsPage />
      </AppShell>
    </AuthGate>
  );
}
