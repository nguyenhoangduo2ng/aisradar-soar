"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Puzzle,
  Settings,
  ShieldCheck,
  Webhook,
  X,
} from "lucide-react";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { useLocale } from "@/lib/i18n";
import { fetchApi, requiresLogin } from "@/lib/api";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLocale();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const isWorkflowsPage = pathname.startsWith("/workflows");
  const isTriggersPage = pathname === "/triggers";
  const isApprovalsPage = pathname === "/approvals";
  const isAppsPage = pathname.startsWith("/apps");
  const isSettingsPage = pathname.startsWith("/settings");
  const isDashboardPage = pathname === "/dashboard" || pathname === "/";

  async function signOut() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    setSignOutError(null);
    let logoutRequestFailed = false;

    try {
      await fetch("/api/v1/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
    } catch {
      logoutRequestFailed = true;
    }

    try {
      const { response, body } = await fetchApi("/api/v1/getinfo");
      if (requiresLogin(response, body)) {
        router.replace("/login");
        return;
      }
      setSignOutError(logoutRequestFailed ? t("logoutRequestFailed") : t("logoutUnconfirmed"));
    } catch {
      setSignOutError(logoutRequestFailed ? t("logoutRequestFailed") : t("sessionUnavailable"));
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label={t("closeNavigation")}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200 md:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[72px] items-center gap-3 border-b border-sidebar-border px-5">
          <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Activity aria-hidden="true" className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight">{t("appName")}</p>
            <p className="truncate text-xs text-muted-foreground">{t("appDescription")}</p>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="ml-auto md:hidden"
            aria-label={t("closeNavigation")}
            onClick={() => setMobileNavOpen(false)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {t("workspace")}
          </p>
          <Link
            href="/dashboard"
            aria-current={isDashboardPage ? "page" : undefined}
            onClick={() => setMobileNavOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isDashboardPage ? "bg-sidebar-accent text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            <LayoutDashboard
              aria-hidden="true"
              className={`size-[18px] ${isDashboardPage ? "text-primary" : ""}`}
            />
            {t("dashboard")}
          </Link>
          <Link
            href="/workflows"
            aria-current={isWorkflowsPage ? "page" : undefined}
            onClick={() => setMobileNavOpen(false)}
            className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isWorkflowsPage ? "bg-sidebar-accent text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            <GitBranch
              aria-hidden="true"
              className={`size-[18px] ${isWorkflowsPage ? "text-primary" : ""}`}
            />
            {t("workflowsTitle")}
          </Link>
          <Link
            href="/triggers"
            aria-current={isTriggersPage ? "page" : undefined}
            onClick={() => setMobileNavOpen(false)}
            className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isTriggersPage ? "bg-sidebar-accent text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            <Webhook aria-hidden="true" className={`size-[18px] ${isTriggersPage ? "text-primary" : ""}`} />
            {t("triggersTitle")}
          </Link>
          <Link
            href="/approvals"
            aria-current={isApprovalsPage ? "page" : undefined}
            onClick={() => setMobileNavOpen(false)}
            className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isApprovalsPage ? "bg-sidebar-accent text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            <ShieldCheck aria-hidden="true" className={`size-[18px] ${isApprovalsPage ? "text-primary" : ""}`} />
            {t("approvalsTitle")}
          </Link>
          <Link
            href="/apps"
            aria-current={isAppsPage ? "page" : undefined}
            onClick={() => setMobileNavOpen(false)}
            className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isAppsPage ? "bg-sidebar-accent text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            <Puzzle aria-hidden="true" className={`size-[18px] ${isAppsPage ? "text-primary" : ""}`} />
            {t("appsTitle")}
          </Link>
          <Link
            href="/settings"
            aria-current={isSettingsPage ? "page" : undefined}
            onClick={() => setMobileNavOpen(false)}
            className={`mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
              isSettingsPage ? "bg-sidebar-accent text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent"
            }`}
          >
            <Settings aria-hidden="true" className={`size-[18px] ${isSettingsPage ? "text-primary" : ""}`} />
            {t("settingsTitle")}
          </Link>
        </div>

        <div className="mt-auto border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3 rounded-lg bg-muted/70 p-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
              A
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{t("account")}</p>
              <p className="truncate text-xs text-muted-foreground">{t("appName")}</p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              aria-label={isSigningOut ? t("signingOut") : t("signOut")}
              title={t("signOut")}
              disabled={isSigningOut}
              onClick={() => void signOut()}
            >
              <LogOut aria-hidden="true" />
            </Button>
          </div>
          {signOutError && (
            <p role="alert" className="mt-3 text-xs leading-5 text-destructive">
              {signOutError}
            </p>
          )}
        </div>
      </aside>

      <div className="md:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center border-b border-border bg-background/90 px-4 backdrop-blur-md md:px-8">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="mr-3 md:hidden"
            aria-label={t("openNavigation")}
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">
              {isWorkflowsPage
                ? t("workflowsTitle")
                : isTriggersPage
                  ? t("triggersTitle")
                  : isApprovalsPage
                    ? t("approvalsTitle")
                    : isAppsPage
                      ? t("appsTitle")
                      : isSettingsPage
                        ? t("settingsTitle")
                    : t("dashboardTitle")}
            </h1>
            <p className="hidden text-xs text-muted-foreground sm:block">{t("appName")}</p>
          </div>
          <span className="ml-3 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
            {t("preview")}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-8 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
