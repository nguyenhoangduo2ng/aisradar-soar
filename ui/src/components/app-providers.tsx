"use client";

import type { ReactNode } from "react";
import { ThemeProvider } from "next-themes";

import { LocaleProvider } from "@/lib/i18n";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      storageKey="aisradar.theme"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      <LocaleProvider>{children}</LocaleProvider>
    </ThemeProvider>
  );
}
