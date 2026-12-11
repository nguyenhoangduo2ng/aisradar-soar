"use client";

import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { SettingsPage } from "@/components/settings-page";

export default function SettingsRoute() {
  return (
    <AuthGate>
      <AppShell>
        <SettingsPage />
      </AppShell>
    </AuthGate>
  );
}
