## Context
A1 (`0002_tenancy.sql`) gives `franchisees(id, franchisor_id, portfolio_id, name, created_at)` with forced RLS, select/insert policies and UPDATE revoked from `app`. The router (`src/server.ts`) matches exact `METHOD path` keys and always sends JSON. `migrate()` (`src/db.ts:34`) applies every `/^\d{4}_.+\.sql$/` file. No event emitter or audit table exists. All G2 decisions and council agreed items are binding; this document records how they are implemented.

## Schema: `migrations/0003_franchisee_contact.sql`
Each `add column` is on one line ending with its class tag (the acceptance test parses this).
```sql
alter table franchisees add column phone text constraint franchisees_phone_e164 check (phone ~ '^\+[1-9][0-9]{1,14}$'); -- class: pii
alter table franchisees add column address_line1 text; -- class: pii
alter table franchisees add column address_line2 text; -- class: pii
alter table franchisees add column address_city text; -- class: pii
alter table franchisees add column address_region text; -- class: pii
alter table franchisees add column address_postal_code text; -- class: pii
alter table franchisees add column address_country char(2) constraint franchisees_country_iso2 check (address_country ~ '^[A-Z]{2}$'); -- class: pii
alter table franchisees add column contact_updated_at timestamptz; -- class: internal
```
- `franchisees_address_complete` CHECK: (line1, city, region, postal_code, country) all null or all non-null, and `address_line2 is null or address_line1 is not null`.
- No postal_code format CHECK (G2 A-R2-2). Length 1–16 after trim is enforced in validate.ts only.
- `grant update (phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country, contact_updated_at) on franchisees to app`. Table-level UPDATE stays revoked.
- `create policy franchisees_update on franchisees for update using (current_setting('app.tenant_id')::uuid in (id, franchisor_id)) with check (same)`, with the setting read exactly as 0002 reads it.
- `franchisee_contact_audit(id uuid pk default gen_random_uuid(), franchisee_id uuid not null references franchisees, franchisor_id uuid not null, portfolio_id uuid not null, actor_tenant_id uuid not null, action text not null check (action in ('set','clear')), changed_fields text[] not null, at timestamptz not null default now())`, every column `-- class: internal`. RLS enabled and forced. Policy `franchisee_contact_audit_select` (tenant in franchisee_id, franchisor_id, portfolio_id). Policy `franchisee_contact_audit_insert` WITH CHECK `actor_tenant_id = tenant and exists (select 1 from franchisees f where f.id = franchisee_id and f.franchisor_id = franchisee_contact_audit.franchisor_id and f.portfolio_id = franchisee_contact_audit.portfolio_id)`. `grant select, insert to app`; `revoke update, delete from app`.
- Indexes `franchisees_franchisor_id_idx on franchisees(franchisor_id)`, `franchisee_contact_audit_franchisee_id_idx on franchisee_contact_audit(franchisee_id)`.

## Down migration convention (G2 NFR-R2-3)
- File `migrations/<name>.down.sql` sits next to `<name>.sql`. `migrate()` filter becomes `/^\d{4}_.+\.sql$/` AND not ending in `.down.sql`.
- New `export async function migrateDown(db: Db, name: string, dir: string = MIGRATIONS_DIR): Promise<void>`: in one transaction, exec `<name>.down.sql`, then `delete from schema_migrations where name = '<name>.sql'`.
- `0003_franchisee_contact.down.sql` order: drop policy `franchisees_update`; revoke the column UPDATE grants; drop table `franchisee_contact_audit`; drop the 2 indexes (`if exists`; the audit index goes with its table); drop constraint `franchisees_address_complete`; drop the 8 columns (the column CHECKs go with them).
- Later migrations follow this convention.

## Router (`src/server.ts`)
- `Ctx` gains `params: Record<string, string>` (empty for exact routes).
- `route()` keeps storing keys as `METHOD path` including `:param` segments, so `listRoutes()` returns `GET /franchisees/:id`, `PATCH /franchisees/:id/contact`, `DELETE /franchisees/:id/contact` (PM note: do not hide param routes).
- Lookup: exact key first; otherwise split on `/`, match same method and segment count, `:x` segments bind `params.x` (decoded). No match → existing 404 `{error:'not_found'}`.
- If a handler returns `status: 204`, the server writes `res.writeHead(204); res.end()` with no body and no content-type.
- The 500 path keeps `console.error(e)`; repo maps 23514 before it reaches there, so no Postgres DETAIL is logged.

## Tenancy module
`validate.ts`:
- `isUuid(s)`; a non-uuid `:id` returns the shared `notFound` (avoids 22P02 → 500).
- `checkContactBody(body)` → `{ input: ContactInput } | { status: 400, body: { errors: FieldError[] } }`. `ContactInput = { phone?: string | null; address?: { line1: string; line2: string | null; city: string; region: string; postalCode: string; country: string } | null }`. Only keys `phone` and `address` are read.
  - `phone`: null, or a string matching `^\+[1-9][0-9]{1,14}$`; otherwise `{field:'phone', code:'e164'}`.
  - `address`: null, or an object. Each of line1, city, region, postalCode, country missing or empty after trim → `{field:'address.<camelCase>', code:'required_with_address'}`. postalCode is trimmed and uppercased; > 16 chars → `{field:'address.postalCode', code:'too_long'}`. country is uppercased; not `^[A-Z]{2}$` → `{field:'address.country', code:'iso_alpha2'}`. line2 is optional (string trimmed, empty → null).
  - Body with neither key, or not an object → `{errors:[{field:'contact', code:'required'}]}`.
  - Errors are listed in the order phone, line1, city, region, postalCode, country. No error ever includes the submitted value.
`repo.ts` (all through `withTenant`, explicit column lists; `listFranchisees` SQL at line 49 untouched):
- `getFranchisee(db, tenantId, id): Promise<FranchiseeDetail | null>`.
- `updateContact(db, tenantId, id, input: ContactInput): Promise<FranchiseeDetail | null | { errors: FieldError[] }>`. In one transaction: `select id, franchisor_id, portfolio_id ... where id=$1` (none → null); `update ... set <group columns>, contact_updated_at = now() where id=$1 returning ...` (0 rows → null); insert audit row with franchisor_id/portfolio_id from the selected row, actor = tenantId, action 'set'. After commit, emit the event and return the detail. Error 23514 maps by constraint name: `franchisees_phone_e164` → phone/e164; `franchisees_address_complete` → address.postalCode/required_with_address; `franchisees_country_iso2` → address.country/iso_alpha2. 42501 from the update policy → null.
- `clearContact(db, tenantId, id): Promise<boolean>`: same steps; sets all 7 columns null; action 'clear'.
- `changed_fields`: `phone` if the phone key is present, plus all 6 address column names if the address key is present, in the order phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country. Clear always writes all 7.
- `FranchiseeDetail = { id, name, franchisorId, portfolioId, contact: { phone, address: {line1, line2, city, region, postalCode, country} | null, updatedAt } }`. `address` is null when address_line1 is null. `updatedAt` is the ISO timestamp or null.
`routes.ts`: order is checkTenant → isUuid(id) → existence (inside repo) → body validation. Because validation must not run before the tree check, the PATCH route first calls `getFranchisee`; null → 404; then validates; then `updateContact`. 200 returns the detail; DELETE returns 204.
Concurrency: last write wins; both writes are audited.

## Events (`src/events.ts`)
- `export type AppEvent = { event: string } & Record<string, unknown>`; `export function emit(e: AppEvent): void`; `export function onEvent(fn: (e: AppEvent) => void): () => void` (returns unsubscribe). Synchronous, in-process; listener errors are swallowed.
- `franchisee.contact_updated` keys: event, event_id (uuid), occurred_at (ISO UTC), franchisor_id, franchisee_id, actor_role, schema_version (1), fields_changed, has_phone, has_full_address.
- `franchisee.contact_cleared` keys: same with fields_cleared instead of fields_changed.
- actor_role is derived from the tenant type: tenant = franchisee id → `franchisee_owner`; tenant = franchisor_id → `franchisor`. A1 does not distinguish office_staff, so it is never emitted; `portfolio` is never emitted because portfolio cannot edit.
- has_full_address = line1, city, region, postal_code, country all non-null after the write (line2 excluded).
- No contact value, including postal_code, is put in any event. This is a deliberate exception to the taxonomy's postal_code allowance for e.franchisee. Both events are added to the seed table in `company-os/analytics/event-taxonomy.md` with Feeds blank.

## Data inventory
| Field | Class | Source | Stored in | Purpose | Lawful basis | Retention | Deletion | Export |
|---|---|---|---|---|---|---|---|---|
| phone | pii | API, location or franchisor | franchisees (PGlite) | franchisor-to-location contact; A7 quotes/follow-ups | contract/legitimate interest — hypothesis pending Q-I1 | life of the franchisee row or until clear; no automatic expiry | DELETE /franchisees/:id/contact | GET /franchisees/:id |
| address_line1 | pii | same | same | postal contact, location identification | same | same | same | same |
| address_line2 | pii | same | same | same as line1 | same | same | same | same |
| address_city | pii | same | same | same as line1 | same | same | same | same |
| address_region | pii | same | same | same as line1; later region rollups | same | same | same | same |
| address_postal_code | pii | same | same | postal contact; A5 routing input | same | same | same | same |
| address_country | pii | same | same | disambiguates phone/postal formats | same | same | same | same |
| contact_updated_at | internal | server clock | franchisees | audit/ops freshness | legitimate interest — hypothesis pending Q-I1 | life of the row | dropped with row | GET /franchisees/:id |
| franchisee_contact_audit.* | internal | server | franchisee_contact_audit | who changed which contact field, when | legitimate interest — hypothesis pending Q-I1 | life of the franchisee row | not cleared (holds no PII) | tenant-scoped SQL only |
- Retention reason: no offboarding flow exists. Follow-up owned by Alex ze PM: the future offboarding change must call clear. The 7-year snapshot figure is for financial records and is not a contact retention period.
- Residency: demo data is in embedded PGlite on the demo host with no cross-border transfer. The production region is an open question.
- Logs: no request bodies are logged; validation errors name field and code only.

## Backup, restore and rollback
- Tier A: no backups (`nfr-baseline.md:46`), so a clear is complete on the demo.
- Production (hypothesis, `nfr-baseline.md:43-44`): cleared values persist in daily snapshots up to 35 days and monthly snapshots up to 7 years. A restore from a snapshot taken before a clear brings the values back, and `franchisee_contact_audit` is rewound by the same restore. Per G2 (OPEN-7b) no replay is claimed; this risk is recorded and not mitigated in this change. A clear log outside the restored store would need a separate nfr-baseline change.
- Production RPO gap: contact data is "Other tenant data" (RPO ≤ 1 h, RTO ≤ 4 h, hypothesis). `#backup` names WAL/PITR for money data only, so production must extend WAL/PITR to `franchisees`. WAL/PITR plus a restore drill are preconditions for Tier B.
- Rollback: revert the route code first or together with the down. `0003 down` permanently destroys all contact values and all audit rows. Tier A RPO for contact data on rollback is unbounded. RTO is DDL time only.

## Release control
No flag. Written P25 waiver, owner Alex ze PM, until F18 lands.

## NFR budgets (hypotheses)
PATCH and DELETE contact ≤ 200 ms p95 including the audit insert; GET /franchisees/:id ≤ 100 ms p95 per role with a primary-key index scan; 1,000 seeded franchisees, 20 warm-up requests, 200 sequential requests; ratchet ≤ 10% worse than base POST /franchisees on the same seed.

## Protected-test amendment
PM-authorised: `add-tenant-hierarchy.16.acceptance.test.ts` COVERED gains exactly `GET /franchisees/:id`, `PATCH /franchisees/:id/contact` and `DELETE /franchisees/:id/contact`. Its happy-path test creates a franchisee as A and asserts GET → 200, PATCH `{phone:'+15550100000'}` → 200, DELETE → 204.
