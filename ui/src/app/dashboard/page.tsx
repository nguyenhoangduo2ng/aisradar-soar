"use client";

import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { DashboardPanel } from "@/components/dashboard-panel";

export default function DashboardPage() {
  return (
    <AuthGate>
      <AppShell>
        <DashboardPanel />
      </AppShell>
    </AuthGate>
  );
}
