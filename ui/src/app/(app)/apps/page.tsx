"use client";

import { AppShell } from "@/components/app-shell";
import { AppsPage } from "@/components/apps-page";
import { AuthGate } from "@/components/auth-gate";

export default function AppsRoute() {
  return (
    <AuthGate>
      <AppShell>
        <AppsPage />
      </AppShell>
    </AuthGate>
  );
}
