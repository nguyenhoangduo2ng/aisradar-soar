# Workflow: Verify UI Build & Security
1. Run `cd ui && npm run typecheck && npm run lint && npm run build` and confirm exit code 0.
2. Search `ui/src/` for `localStorage`, `sessionStorage`, or unmasked `console.log` in newly modified files. Storing credentials, tokens or API keys there is a violation. Non-sensitive UI preferences (language, theme) are allowed.
3. Summarize modified file paths and verification results concisely.
