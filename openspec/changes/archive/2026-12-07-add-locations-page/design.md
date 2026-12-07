## Files
- `demo-app/src/server.ts`: read `locations.html`, `locations.js`, `locations-view.js` with the existing `readWeb`; register `page('GET','/locations',…)` (`text/html; charset=utf-8`), `page('GET','/locations.js',…)` and `page('GET','/locations-view.js',…)` (`text/javascript; charset=utf-8`). No `route()` call, nothing reads `DEMO_MODE`.
- `demo-app/src/web/index.html`: `<nav></nav>` → `<nav><a href="/locations">Locations</a></nav>`. Nothing else changes.
- `demo-app/src/web/locations.html`: same `<head>` (viewport, DESIGN.md@1 `:root` tokens) and header as index.html; `<nav><a href="/locations" aria-current="page">Locations</a></nav>`; one `<script type="module" src="/locations.js"></script>`, no inline script; the add form; the contact form as `<template id="contact-form-template">` with `<form method="post">` and inputs named `phone`, `address.line1`, `address.line2`, `address.city`, `address.region`, `address.postalCode`, `address.country`, each `autocomplete="off"`; one `<dialog>`.
- `demo-app/src/web/locations-view.js`: pure ES module (package.json has `"type": "module"`, so Node imports it in tests). Exports `isTenantId(s)` (same anchored case-insensitive uuid as `checkTenant` in `validate.ts`), `isSelfFranchisee(rows, id)`, `isUnsupportedList(rows, id)`, `CONTACT_FIELDS`, `fieldErrorMessage(code)`, `splitFieldErrors(errors, fields)` → `{byField: {[field]: message}, formLevel: string[]}`.
- `demo-app/src/web/locations.js`: imports from `/locations-view.js`; `let actingTenantId` at module scope plus a request generation counter.

## A9 contract used (from `demo-app/src/tenancy/validate.ts`)
PATCH body `{phone?: string|null, address?: {line1, line2, city, region, postalCode, country}|null}`. The page builds it from the inputs: empty phone is omitted; address is sent only if any address input is non-empty. Error codes → sentences: `required` → "Enter a phone number or an address.", `e164` → "Enter the phone in international format, like +15555550123.", `required_with_address` → "This field is required when you enter an address.", `too_long` → "Postal code must be 16 characters or fewer.", `iso_alpha2` → "Use a 2-letter country code, like US.". Unknown codes → "This value isn't valid.".

## Behaviour
- **F1** `<label for="acting-tenant">Acting as tenant id</label>` + `<input id="acting-tenant" name="tenantId">` with `Demo only, not authentication`. Invalid → `Enter a valid tenant id.`, no fetch. Valid → clear table and any panel, bump generation, `GET /franchisees`; responses with a stale generation are dropped. Acting-as slot shows the id in `--font-mono` plus `(franchisor)`/`(location)`.
- **F2** `<table>` Name/Actions, built with `createElement`/`textContent` only. Below 600px (local value, not in DESIGN.md) rows render as stacked cards (`--color-border`, 8px radius, 16px gutter). `isSelfFranchisee` → Add hidden + `Locations are added by your franchisor.` (office-staff uses this view). `isUnsupportedList` → no rows, Add hidden, `This page supports franchisor or location ids only`. `[]` → `No locations to show for this id.`
- **F3** `<form method="post">`, submit `preventDefault`, `POST /franchisees` `{franchisorId: actingTenantId, name}`; button disabled with `Saving…`; 201 appends row + `Location added.`; 404 → `This id can't add locations.`
- **F4** per-row `<button aria-expanded>` `Edit contact for <name>`; one panel at a time; `Loading contact details…`; `GET /franchisees/:id`; clone template; accessible names `Phone for <name>` etc. 400 `{errors}` → `splitFieldErrors`: by-field messages go in an element referenced by `aria-describedby` with `aria-invalid="true"`, text + icon in `--color-danger`; form-level and `{error}`/404 go to `role="status"`. Network failure → `Couldn't save. Your changes are still in the form.` Success re-fetches and announces `Contact details saved for <name>.` Escape/Cancel remove the panel DOM and refocus the toggle.
- **F5** `<dialog>` `Clear phone and address for <name>? This can't be undone.`; Cancel autofocused; confirm → `DELETE /franchisees/:id/contact`, `Clearing…`; success `Contact details cleared for <name>.`, focus back to Clear.
- Load: `Loading locations…` with `aria-busy="true"`; error `Couldn't load locations. Try again.` + `Retry`.

## States table (exact strings, asserted by test 13)
| Flow | Strings |
|---|---|
| F1 | `Choose a tenant to act as.` · `Enter a valid tenant id.` · `Demo only, not authentication` |
| F2 | `Loading locations…` · `No locations to show for this id.` · `Couldn't load locations. Try again.` · `Retry` · `Locations are added by your franchisor.` · `This page supports franchisor or location ids only` |
| F3 | `Saving…` · `Location added.` · `This id can't add locations.` |
| F4 | `Loading contact details…` · `Saving…` · `Couldn't save. Your changes are still in the form.` · `Contact details saved for` |
| F5 | `Clear phone and address for` · `This can't be undone.` · `Clearing…` · `Contact details cleared for` |
| F6 | nav `Locations` (`aria-current="page"` on /locations) |

## Decisions and waivers
- G2: paste field only; no seed module; no listing route. DEMO_MODE clauses are met vacuously (no RLS-bypassing listing exists).
- G2 waivers: P25 (unflagged, rollback = revert commit); performance.queries (unpaged `GET /franchisees`, demo data 2 per franchisor, asserted by test 4). `demo-app/src/tenancy/` untouched.
- Events: none added; `franchisee.contact_updated`/`contact_cleared` unchanged at schema_version 1; `actor_role` when acting via a pasted id is demo-only. Success metric semantic ID: none.
- Data inventory: (a) `franchisees.phone` pii; (b) `franchisees.address_*` pii, all-or-none; (c) `contact_updated_at` internal; (d) `franchisee_contact_audit` append-only, field names/action/actor/time, no values; (e) names and ids internal; (f) acting id internal, JS memory only. DSAR: export = `GET /franchisees/:id`; erase = `DELETE /franchisees/:id/contact`; per-subject bulk export/erasure is a gap.
- A9 `{errors:[{field, code}]}` already exists on main; `api-conventions.md` `api.errors` is stale (separate docs fix).

## Manual browser check (UNVERIFIED, P15)
`openspec/changes/add-locations-page/browser-check.md`. Setup: `node demo-app/scripts/seed.ts` prints portfolio P; `POST /franchisors` ×2 with `x-tenant-id: P`, body `{portfolioId: P, name}`; `POST /franchisees` ×2 per franchisor with `x-tenant-id: F`, body `{franchisorId: F, name}`; no contact values seeded. Checks: 360px stacking, Tab order and visible focus, Escape, dialog focus, panel DOM clearing, tenant-switch race (paste F1 then F2 immediately → only F2 rows), Add double-submit disabled, field-error placement in the browser, live-region announcements, cross-tenant check.
