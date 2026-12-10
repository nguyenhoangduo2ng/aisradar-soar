"use client";

import { Languages } from "lucide-react";

import { useLocale } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale();

  return (
    <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-sm text-foreground shadow-sm">
      <Languages aria-hidden="true" className="size-4 text-muted-foreground" />
      <span className="sr-only">{t("language")}</span>
      <select
        aria-label={t("language")}
        className="cursor-pointer bg-transparent outline-none"
        value={locale}
        onChange={(event) => setLocale(event.currentTarget.value === "en" ? "en" : "vi")}
      >
        <option value="vi">Tiếng Việt</option>
        <option value="en">English</option>
      </select>
    </label>
  );
}
