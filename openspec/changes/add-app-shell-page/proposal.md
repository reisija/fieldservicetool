## Why
The demo app has no page a person can open in a browser. It only answers JSON at `GET /health`, and `createServer` always sends responses through `sendJson` (server.ts:61), so no route can return HTML. Without one shared shell, each later feature (jobs A2, the dashboard A6, brand overlays A7) would have to invent its own first screen, layout, and theming. This change is a demo scaffold, not a validated customer need.

## What Changes
- Add an optional `contentType` to the `Handler` result. When it is set and `body` is a string, the router writes the body raw with that `content-type` and a `content-length`. Otherwise the existing `sendJson` path runs unchanged.
- Add a separate page-route map (`page(method, path, handler)`) for HTML/JS routes. `listRoutes()` keeps returning only JSON API routes and is documented as "lists JSON API routes (tenant-coverage gate)".
- Add `demo-app/src/web/index.html`, read once at startup with its path resolved from `import.meta.url`, served at `GET /` as `text/html; charset=utf-8`.
- Add `demo-app/src/web/badge.js`, served at `GET /badge.js` as `text/javascript; charset=utf-8`. It exports a pure `badgeState(outcome)` function and, only when `document` exists, updates the badge from `GET /health`.
- The page has `lang="en"`, a viewport meta tag, a `<main>` landmark, the app name "Mini franchise ops", an empty `<nav></nav>`, a static "acting as: Not signed in" slot, and a badge whose no-JS label is "status unknown".
- One inline `<style>` defines all 12 DESIGN.md@1 color tokens on `:root` and redefines them under `@media (prefers-color-scheme: dark)`. Component CSS uses only `var(--color-*)` and `color-mix()`, with no hex literals.
- `GET /health`, `HEAD /`, `GET /index.html`, and `readJson` behaviour do not change. No dependencies are added, and no protected test is edited.
