## Why
The demo app has a home page (A0) and working tenant-scoped APIs for franchisors, franchisees (A1) and location contact details (A9), but nothing a person can click, so a franchisor can't see, add or maintain its locations without calling the API by hand. Later pages (jobs, dashboard, brand templates) also need a working example of a tenant-scoped page that reads and writes only through the existing API.

## What Changes
- Add page routes `GET /locations`, `GET /locations.js` and `GET /locations-view.js`, registered with `page()`, so `listRoutes()` is unchanged.
- Add `demo-app/src/web/locations.html`, `locations.js` (DOM) and `locations-view.js` (pure helpers: `isTenantId`, `isSelfFranchisee`, `isUnsupportedList`, `CONTACT_FIELDS`, `fieldErrorMessage`, `splitFieldErrors`).
- Acting tenant: a pasted tenant id held in JS memory only, labelled "Demo only, not authentication". No tenant-listing route, no seed module, nothing reads `DEMO_MODE`.
- The page lists locations, adds a location (`POST /franchisees` with `franchisorId` = acting id), and edits or clears phone and address on demand per row (`GET /franchisees/:id`, `PATCH`/`DELETE /franchisees/:id/contact`).
- A0 nav gets `<a href="/locations">Locations</a>`. This needs an audited amendment of the frozen test `add-app-shell-page.1`.
- No new JSON endpoint, no migration, no new analytics event, no change under `demo-app/src/tenancy/`.
- G2 waivers cited: P25 (unflagged) and performance.queries (unpaged `GET /franchisees`).
