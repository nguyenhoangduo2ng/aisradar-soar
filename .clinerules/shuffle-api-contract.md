# Shuffle Backend API & Security Rules
- Always use existing fetch/API helpers in `ui/src/lib/` with `credentials: "include"` so server cookies handle authentication.
- Never read or write `authorization`, API keys, or passwords in `localStorage` or `sessionStorage`.
- Mask sensitive keys (`authorization`, `password`, `token`, `secret`, `api_key`, `key`) as `REDACTED` before rendering raw JSON payloads or execution arguments.
- Never log request/response bodies containing credentials or alerts to `console.log`.
