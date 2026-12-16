# SheCycle workspace guidance

- Keep the client and API separated in `client/` and `server/`; use JavaScript ES modules.
- Keep secrets in the server `.env`, never in Vite-exposed variables or checked-in files.
- Keep health data user-scoped, validate all inputs server-side, and avoid fabricated cycle statistics.
- Use date-only-safe utilities for period dates and label predictions as estimates.
- Build features in phases and verify with `npm run check` before reporting completion.
- Keep the UI accessible, responsive, and consistent with the SheCycle rose/lavender/cream design.
