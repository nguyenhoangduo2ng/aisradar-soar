"use client";

import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { WorkflowsPanel } from "@/components/workflows-panel";

export default function WorkflowsPage() {
  return (
    <AuthGate>
      <AppShell>
        <WorkflowsPanel />
      </AppShell>
    </AuthGate>
  );
}
