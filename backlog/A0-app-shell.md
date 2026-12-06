---
template: intent@1
target: demo-app
profile: fast
labels: [ui]
---
# App shell and status page

## Problem
The demo app has no page a person can open. It only answers JSON at `GET /health`. Each later feature (jobs, the dashboard, brand overlays) would otherwise have to invent its own first screen, layout, and theming. One small, styled shell with a nav that later features add links to gives the app a single entry point and gives the factory a cheap, visible change to show the whole loop on.

## Who is affected
franchisor, franchisee-owner, office-staff

## Evidence
- No customer evidence. This is a demo scaffold, not a validated customer need.
- docs/08-demo-app-and-backlog.md §1: the web layer is static HTML and JS pages per feature, no build step, styled from `demo-app/DESIGN.md`.
- demo-app seed: `src/server.ts` registers only `GET /health`, which returns `{"status":"ok","db":"ok"}`. Every response goes through `sendJson`, and any other path returns a JSON 404.

## Success metric (draft)
`GET /` returns 200 `text/html` with the app name and a status badge that matches `/health`, and the change reaches G4 on the `fast` profile within its $3 budget.

## Constraints
- `GET /` serves one static HTML page with no build step and no framework. The badge may use a few lines of plain JS to call `GET /health`.
- The page shows the app name "Mini franchise ops", a status badge, and an empty nav placeholder (`<nav>` with no links yet). Later items add links: jobs (A2), the dashboard (A6), and the brand overlay (A7).
- The badge reflects `/health`: it shows an ok state when `/health` returns `status: ok`, and an error state with a text label when the call fails or returns anything else. State colors come from the DESIGN.md state tokens and always pair with a text label.
- Styling uses only CSS custom properties from `demo-app/DESIGN.md@1`, defined on `:root` and redefined under `@media (prefers-color-scheme: dark)`. Component CSS has no hard-coded hex values.
- Works at 360px wide with no horizontal scroll.
- The page has a `lang` attribute and a `main` landmark. The app name, nav, and badge label render without JS. Without JS the badge shows a neutral "status unknown" label.
- The header has a static "acting as" slot that reads "Not signed in", for the DESIGN.md principle that every page shows the acting tenant. Real tenant context comes with auth.
- `/health` keeps its current JSON response. `cd demo-app && npm run check` passes.

## Out of scope
Authentication and login, tenant branding and brand overlays (A7), resolving the acting tenant, any business data, and any link targets in the nav.
