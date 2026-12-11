"use client";

import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { TriggersPage } from "@/components/triggers-page";

export default function TriggersRoute() {
  return (
    <AuthGate>
      <AppShell>
        <TriggersPage />
      </AppShell>
    </AuthGate>
  );
}
