"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/lib/i18n";
import { fetchApi, requiresLogin } from "@/lib/api";

export function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"checking" | "authenticated" | "error">("checking");

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const { response, body } = await fetchApi("/api/v1/getinfo");
        if (!active) {
          return;
        }
        if (requiresLogin(response, body)) {
          router.replace("/login");
          return;
        }
        setStatus("authenticated");
      } catch {
        if (active) {
          setStatus("error");
        }
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  if (status === "authenticated") {
    return children;
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <section className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 text-center shadow-xl shadow-black/5">
        <div
          aria-hidden="true"
          className="mx-auto mb-5 grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"
        >
          <span className="size-2.5 animate-pulse rounded-full bg-primary" />
        </div>
        <h1 className="text-lg font-semibold">{t("appName")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {status === "checking" ? t("sessionChecking") : t("sessionUnavailable")}
        </p>
        {status === "error" && (
          <button
            type="button"
            className="mt-5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => {
              setStatus("checking");
              setAttempt((value) => value + 1);
            }}
          >
            {t("retry")}
          </button>
        )}
      </section>
    </main>
  );
}
