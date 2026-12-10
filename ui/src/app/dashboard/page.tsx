"use client";

import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { LayoutDashboard } from "lucide-react";
import { useLocale } from "@/lib/i18n";

export default function DashboardPage() {
  const { t } = useLocale();

  return (
    <AuthGate>
      <AppShell>
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm md:p-8">
          <div className="flex items-start gap-4">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <LayoutDashboard aria-hidden="true" className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{t("dashboardTitle")}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("dashboardPlaceholder")}
              </p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {t("dashboardHint")}
              </p>
            </div>
          </div>
        </section>
      </AppShell>
    </AuthGate>
  );
}
