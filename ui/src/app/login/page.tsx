"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, ShieldCheck } from "lucide-react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchApi, getApiMessage } from "@/lib/api";
import { useLocale } from "@/lib/i18n";

const unsupportedReasons = new Set(["MFA_REDIRECT", "MFA_SETUP", "SSO_REDIRECT"]);

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const username = formData.get("username");
    const password = formData.get("password");

    if (typeof username !== "string" || typeof password !== "string") {
      setErrorMessage(t("loginFailed"));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { response, body } = await fetchApi("/api/v1/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const reason = typeof body?.reason === "string" ? body.reason : null;

      if (reason && unsupportedReasons.has(reason)) {
        setErrorMessage(t("unsupportedAuth"));
        return;
      }

      if (!response.ok || body?.success !== true) {
        setErrorMessage(getApiMessage(body) ?? t("loginFailed"));
        return;
      }

      router.replace("/dashboard");
    } catch (error) {
      setErrorMessage(error instanceof TypeError ? t("connectionError") : t("requestFailed"));
    } finally {
      form.reset();
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(460px,0.95fr)]">
        <section className="relative hidden overflow-hidden bg-slate-950 px-12 py-10 text-white lg:flex lg:flex-col xl:px-20">
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(38,194,179,0.2),transparent_42%)]" />
          <div aria-hidden="true" className="absolute -bottom-36 -left-20 size-[480px] rounded-full border border-white/5" />
          <div aria-hidden="true" className="absolute -bottom-16 -left-0 size-[320px] rounded-full border border-white/5" />
          <div className="relative flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Activity aria-hidden="true" className="size-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">{t("appName")}</span>
          </div>

          <div className="relative my-auto max-w-xl pb-16">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300">
              <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
              {t("appDescription")}
            </div>
            <h1 className="text-4xl font-semibold leading-[1.14] tracking-tight xl:text-5xl">
              {t("securityOperations")}
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-slate-300">
              {t("securityOperationsDescription")}
            </p>
            <div className="mt-12 flex items-center gap-3 text-sm text-slate-400">
              <span className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/5">
                <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
              </span>
              {t("privacyNote")}
            </div>
          </div>
          <p className="relative text-xs text-slate-500">AISRadar</p>
        </section>

        <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
          <header className="flex items-center justify-between lg:justify-end">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
                <Activity aria-hidden="true" className="size-5" />
              </span>
              <span className="font-bold tracking-tight">{t("appName")}</span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </header>

          <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
            <p className="text-sm font-semibold text-primary">{t("signIn")}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">{t("signInTitle")}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("signInDescription")}</p>

            <form className="mt-8 space-y-5" onSubmit={submitLogin}>
              <div className="space-y-2">
                <label htmlFor="username" className="text-sm font-medium">
                  {t("username")}
                </label>
                <Input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder={t("usernamePlaceholder")}
                  required
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-11 rounded-xl px-3.5"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium">
                  {t("password")}
                </label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t("passwordPlaceholder")}
                  required
                  className="h-11 rounded-xl px-3.5"
                />
              </div>
              {errorMessage && (
                <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
                  {errorMessage}
                </p>
              )}
              <Button
                type="submit"
                size="lg"
                className="h-11 w-full rounded-xl text-sm"
                disabled={isSubmitting}
              >
                {isSubmitting ? t("signingIn") : t("signInButton")}
                {!isSubmitting && <ArrowRight aria-hidden="true" className="ml-auto size-4" />}
              </Button>
            </form>

            <p className="mt-8 text-center text-xs leading-5 text-muted-foreground">{t("privacyNote")}</p>
          </div>

          <footer className="text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} AISRadar
          </footer>
        </section>
      </div>
    </main>
  );
}
