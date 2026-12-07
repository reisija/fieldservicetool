---
template: intent@1
target: demo-app
profile: standard
labels: [ui, tenancy, pii]
overrides: {"budget": {"maxUsd": 20}, "council": {"seats": ["pm", "architect", "skeptic", "ux", "analytics", "nfr", "privacy"]}}
---
# Locations page

## Problem
The app has a home page (A0) and working APIs for the tenant hierarchy (A1) and location contact details (A9), but there is nothing a person can click. A franchisor can't see its locations, add one, or keep their phone and address up to date without calling the API by hand. Every later feature (jobs, the dashboard, brand templates) also needs a working example of a tenant-scoped page that reads and writes through the API.

## Who is affected
franchisor, franchisee-owner, office-staff

## Evidence
- No customer evidence. This is a demo-app feature, and the personas in `company-os/customers/personas/` are hypotheses.
- Current app (main): `GET /` serves the A0 shell with an empty `<nav>` and an "acting as: Not signed in" slot. The A1 API offers `GET/POST /franchisors` and `GET/POST /franchisees`. The A9 API offers `GET /franchisees/:id`, `PATCH /franchisees/:id/contact` and `DELETE /franchisees/:id/contact`. All are scoped by the `x-tenant-id` header and return 404 outside the tenant.
- There is no authentication yet, so a page can't know who the user is.

## Success metric (draft)
In a browser, a person acting as a franchisor can see its locations, add a location, and set or clear a location's phone and address, with every request going through the existing tenant-scoped API. Acting as another franchisor shows none of them.

## Constraints
- A page at `/locations` (a page route, so it stays out of `listRoutes()`) with:
  - a table of the acting tenant's locations;
  - an "Add location" form;
  - per location, an edit form for phone and address and a "Clear contact details" action.
  It calls only the existing JSON API with the `x-tenant-id` header and adds no new data endpoint for its own use.
- A0's nav gets a "Locations" link. A0's frozen test asserts an empty `<nav></nav>`, so this needs an audited amendment of that one test. Say so as a contract risk.
- **Acting as (demo only):** with no auth, the page needs a way to choose the acting tenant. Any way of listing tenants that bypasses RLS must be demo-only:
  - off by default;
  - enabled only by an explicit setting such as `DEMO_MODE=1`;
  - returns 404 when off;
  - visibly labelled "Demo only, not authentication" in the UI.

  The council and G2 decide the mechanism: for example a demo endpoint listing seeded tenants, or pasting a tenant id.
- **Design:** use only `demo-app/DESIGN.md@1` tokens. Layouts work at 360px (stack, no horizontal scroll). Every form has labels, keyboard access, visible focus, and loading, empty and error states with text, not color alone.
- **API conventions:** follow `company-os/domain/api-conventions.md`. Show validation errors from A9 (`{errors:[{field, code}]}`) next to the matching field.
- **Privacy:** contact values never appear in logs, URLs or analytics events. The page doesn't cache contact data beyond the current view.
- `npm run check` passes. Test what can be tested without a browser, such as served HTML structure, the page-route map and demo-mode gating. Rendering at 360px and DOM behaviour may stay UNVERIFIED (P15) until a browser check.

## Out of scope
- Real authentication, users, roles and sessions.
- Editing or deleting franchisors or locations (other than contact details), and portfolio management.
- Paging, search and sorting beyond the API's default order.
- Brand overlays per tenant (A7).
