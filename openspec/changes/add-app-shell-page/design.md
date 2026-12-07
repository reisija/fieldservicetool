## Router (demo-app/src/server.ts)
- `Handler` result becomes `{ status?: number; body: unknown; contentType?: string }`. After the handler runs: if `out.contentType` is set and `typeof out.body === 'string'`, call `res.writeHead(status, { 'content-type': out.contentType, 'content-length': Buffer.byteLength(out.body) })` and `res.end(out.body)`. Otherwise call `sendJson` as today. One response path only.
- New `const pages = new Map<string, Handler>()` and `export function page(method, path, handler)`. Lookup in `createServer`: `routes.get(key) ?? pages.get(key)`. `listRoutes()` still returns `[...routes.keys()]`, with a doc comment: "Lists JSON API routes (tenant-coverage gate). Page routes are excluded." Protected test add-tenant-hierarchy.16 stays as it is and keeps passing.
- `readJson` still runs for page routes too, so this behaviour is unchanged. `HEAD /` and `/index.html` are not registered, so they keep returning the JSON 404.

## Static assets (demo-app/src/web/)
- `index.html` and `badge.js` are read once at module load with `readFileSync(fileURLToPath(new URL('./web/index.html', import.meta.url)), 'utf8')`, so the path does not depend on the cwd. Page routes: `GET /` → `text/html; charset=utf-8`, `GET /badge.js` → `text/javascript; charset=utf-8`.
- index.html structure: `<!doctype html><html lang="en">`, the viewport meta, `<title>Mini franchise ops</title>`, and one `<style>`. The body contains `<header>` with the app name and `<span class="acting-as">acting as: Not signed in</span>`, then `<nav></nav>`, then `<main>` with `<span class="badge" data-state="unknown" role="status">status unknown</span>`, then `<script type="module" src="/badge.js"></script>`.
- The acting-as slot is a deliberate static stub of the DESIGN.md Tenant header. It ignores `x-tenant-id`. Real tenant context comes with auth.

## CSS
- The style starts with exactly `:root { ... }` (12 tokens, light values from DESIGN.md:31-50) and then `@media (prefers-color-scheme: dark) { :root { ... } }` (dark values). These two blocks are the only places hex is allowed.
- `*, *::before, *::after { box-sizing: border-box; }`. `body` gets `margin: 0`, `background: var(--color-bg)`, `color: var(--color-text)`, `overflow-wrap: anywhere`, and a 15px/1.5 body font. The header bar uses `var(--color-brand-primary)` and `var(--color-brand-on-primary)`. Page gutter is 16px. There are no widths or min-widths over 360px.
- Badge: 13px, radius 4px, 1px border. `[data-state="unknown"]` and `[data-state="loading"]` use `color: var(--color-text-secondary)`, `background: var(--color-surface)`, `border-color: var(--color-border)`. `[data-state="ok"]` uses `color: var(--color-success)` with `background: color-mix(in srgb, var(--color-success) 12%, transparent)`. `[data-state="error"]` does the same with `--color-danger`.

## badge.js (plain ES module, no build)
- `export const LOADING_LABEL = 'checking status';`
- `export function badgeState(outcome)`. `outcome` is `{ rejected: true }` or `{ ok: boolean, text: string }`. It returns ok only when `!outcome.rejected && outcome.ok === true` and `JSON.parse(outcome.text).status === 'ok'`, with the parse error caught. Everything else returns error.
- The DOM wiring is guarded by `typeof document !== 'undefined'`. It sets the badge to `data-state="loading"` with LOADING_LABEL, runs `fetch('/health')` and `res.text()`, then applies `badgeState` and sets `data-state` and `textContent`. If fetch rejects, it calls `badgeState({ rejected: true })`.

## Not affected
No tables, migrations, tenancy, or money code changes, so RLS, `withTenant`, and audit do not apply. Rollback means removing the two page routes, the `contentType` branch, and `src/web/`.
