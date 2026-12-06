## Why
A franchisee (location) row holds only a name, so the franchisor cannot reach its locations through the system. A5 (routing by postal code) and A7 (quotes and follow-ups) also have nowhere to read a location's phone or address from. For an owner-operated location this data can be personal data. It has to stay inside the tenant tree (the location, its franchisor, its portfolio) and meet `company-os/policies/privacy.md`.

## What Changes
- Migration `0003_franchisee_contact.sql` adds 7 nullable `-- class: pii` contact columns (phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country) and `contact_updated_at` (`-- class: internal`) to `franchisees`. It also adds a strict E.164 CHECK on phone, an `^[A-Z]{2}$` CHECK on country, an all-or-none address CHECK, a column-level UPDATE grant, the `franchisees_update` policy (location and its franchisor only), the append-only `franchisee_contact_audit` table with forced RLS, and 2 indexes.
- A new executable rollback file `0003_franchisee_contact.down.sql`. `migrate()` in `src/db.ts` skips `*.down.sql` files.
- The router in `src/server.ts` gains `:param` path segments (`ctx.params`) and sends 204 responses with no body.
- New routes: `GET /franchisees/:id` (this is also the privacy export path), `PATCH /franchisees/:id/contact`, and `DELETE /franchisees/:id/contact` (clear). All three run through `withTenant`/`ctx.db` and return 404 for rows outside the tenant tree.
- New `src/events.ts`, an in-process emitter. It emits `franchisee.contact_updated` and `franchisee.contact_cleared` after commit, with field names and booleans only.
- `GET /franchisees` (list) is unchanged.
- No feature flag. A written P25 waiver (owner Alex ze PM) covers the gap until F18.
