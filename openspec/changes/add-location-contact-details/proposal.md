## Why
A franchisee (location) row holds only a name, so a franchisor cannot reach its own locations from the system, and later changes (A5 lead routing by postal code, A7 quotes and follow-ups) have nowhere to read a location's phone or address from. For an owner-operated location these fields can be personal data, so they must stay inside the tenant tree (the location, its franchisor, its portfolio), be editable only through an audited path, be clearable, and never appear in logs, errors, audit rows or events.

## What Changes
- Migration `0003_franchisee_contact.sql` adds 7 nullable `-- class: pii` columns (`phone`, `address_line1`, `address_line2`, `address_city`, `address_region`, `address_postal_code`, `address_country`) plus `contact_updated_at` (`-- class: internal`) to `franchisees`, a phone E.164 CHECK, a country `^[A-Z]{2}$` CHECK, an all-or-none address CHECK, column-level UPDATE grants to `app`, a `franchisees_update` policy (location and its franchisor only), the append-only audit table `franchisee_contact_audit` (forced RLS, field names only) and 2 indexes.
- New down-migration convention: `0003_franchisee_contact.down.sql`, applied by a new `migrateDown(db, name)` in `src/db.ts`; `migrate()` no longer picks up `*.down.sql` files.
- Router in `src/server.ts` gains `:param` path segments (`ctx.params`) and 204 responses without a body. Param routes are listed by `listRoutes()`.
- New routes: `GET /franchisees/:id` (also the privacy export path), `PATCH /franchisees/:id/contact`, `DELETE /franchisees/:id/contact`. Out-of-tree or non-uuid ids return the existing `{error:'not_found'}` 404.
- `GET /franchisees` (list) is unchanged: no contact fields are added.
- New in-process event module `src/events.ts` emitting `franchisee.contact_updated` and `franchisee.contact_cleared` after commit, with no contact values in the payload.
- Audited amendment (PM-authorised) of protected test `add-tenant-hierarchy.16.acceptance.test.ts`: add the 3 new routes to `COVERED` and call them in its happy-path test.
- Seed rows for the 2 events in `company-os/analytics/event-taxonomy.md`.
- Ships without a feature flag under a written P25 waiver (owner Alex ze PM until F18).
