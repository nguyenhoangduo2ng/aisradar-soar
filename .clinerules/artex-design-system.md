# ARTEX UI Design System Rules
- Reuse existing UI primitives in `ui/src/components/ui/` (Button, Dialog, Badge, Input, Textarea, Table, Tabs) before creating new ones.
- Follow existing Tailwind CSS variables and color tokens already used in `ui/src/app/` — never hardcode random hex colors.
- All user-facing text (labels, placeholders, errors, badges) must go through `t("key")` from `useLocale()` in `ui/src/lib/i18n.tsx`. Never hardcode strings. Add every new key to BOTH `vi` and `en` in `messages`, so `MessageKey` stays valid.
- Ensure every interactive dialog/form handles loading, empty, and error states cleanly.
