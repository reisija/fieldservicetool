## Design: add-location-contact-details (A9)

### Infrastructure decisions (closing the previous readiness gaps)
- **Router (`src/server.ts`).** `route()` keeps exact-match keys. A key containing `:name` segments is also stored as a pattern. Lookup tries the exact key first, then the patterns in registration order. A pattern matches only when the segment counts are equal. `Ctx` gains `params: Record<string, string>`, which is `{}` for exact routes. If a handler returns `status: 204`, the server calls `res.writeHead(204); res.end()` and writes no body or content-type. Unmatched paths still return `404 {error:'not_found'}`.
- **Migration filter (`src/db.ts:28`).** The regex becomes `/^\d{4}_[^.]+\.sql$/`, so files named `*.down.sql` are never applied or recorded. Convention (it applies to later migrations too): `NNNN_name.down.sql` sits next to `NNNN_name.sql`. Verify runs it by exec'ing the file as superuser and deleting the `schema_migrations` row for `NNNN_name.sql`.
- **Events (`src/events.ts`).** `emit(e: {event: string; ...props}): void` and `onEvent(fn): () => void` (the returned function unsubscribes). The emitter is synchronous and in-process, with no transport. Routes call `emit` only after `withTenant` resolves.
- **Id validation.** `:id` must match the uuid regex. If it doesn't, the route returns `notFound` and never queries the DB.

### Schema (0003_franchisee_contact.sql)
Contact columns on `franchisees`, all nullable with no default:
- `phone text check (phone ~ '^\+[1-9][0-9]{1,14}$') -- class: pii`
- `address_line1`, `address_line2`, `address_city`, `address_region`, `address_postal_code`: `text -- class: pii`
- `address_country char(2) check (~ '^[A-Z]{2}$') -- class: pii`
- `contact_updated_at timestamptz -- class: internal`

Constraint `franchisees_address_complete`: (line1, city, region, postal_code, country) are either all null or all non-null, and line2 is null unless line1 is non-null. Postal code has no format CHECK (G2): the API trims and uppercases it and accepts 1 to 16 characters.

Grants and policy:
- `grant update (phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country, contact_updated_at) on franchisees to app`. Table-level UPDATE stays revoked.
- Policy `franchisees_update for update using/with check (current_setting('app.tenant_id')::uuid in (id, franchisor_id))`. It reads the setting the same way 0002 does.

Audit table `franchisee_contact_audit(id uuid pk default gen_random_uuid(), franchisee_id uuid not null references franchisees, franchisor_id uuid not null, portfolio_id uuid not null, actor_tenant_id uuid not null, action text check in ('set','clear'), changed_fields text[] not null, at timestamptz not null default now())`:
- Every column is tagged `-- class: internal`.
- RLS is enabled and forced.
- Select policy: tenant in (franchisee_id, franchisor_id, portfolio_id).
- Insert WITH CHECK: actor_tenant_id = tenant, and a franchisees row exists with the same (id, franchisor_id, portfolio_id).
- app gets select and insert. Update and delete are revoked.

Indexes: `franchisees_franchisor_id_idx` and `franchisee_contact_audit_franchisee_id_idx`.

**Down file order:**
1. Drop the policy `franchisees_update`.
2. Revoke the column grants.
3. Drop `franchisee_contact_audit`.
4. Drop the 2 indexes.
5. Drop the constraint.
6. Drop the 8 columns.

### API
**GET /franchisees/:id** returns `{id, name, franchisor_id, portfolio_id, contact:{phone, address:{line1,line2,city,region,postal_code,country}|null, updated_at}}`. The query uses an explicit column list under `withTenant`. A row with no address returns `address: null`.

**PATCH /franchisees/:id/contact**
- Body: `{phone?: string|null, address?: {line1, line2?, city, region, postalCode, country}|null}`. Input keys are camelCase; output uses `postal_code`, per the agreed GET shape.
- Each group is replaced whole. There is no per-field merge.
- Steps, all in one `withTenant` transaction:
  1. Select the id. No row returns 404.
  2. Validate. Failure returns 400 `{errors:[{field,code}]}`.
  3. `UPDATE ... RETURNING`, also setting `contact_updated_at = now()`. rowCount 0 returns 404.
  4. Insert an audit row with action 'set' and changed_fields set to the column names in the body. franchisor_id and portfolio_id are read from the row.
  5. Return 200 with the GET body.

**Error codes:**
- Phone not E.164: `{field:'phone', code:'e164'}`.
- Missing required address field: one `{field:'address.<line1|city|region|postalCode|country>', code:'required_with_address'}` per missing field.
- A DB error with SQLSTATE 23514 maps to 400 `{errors:[{field:'contact', code:'check_violation'}]}`. The pg error and its DETAIL are never logged. This is a design choice (see gaps).

**DELETE /franchisees/:id/contact** nulls all 7 contact columns and sets `contact_updated_at = now()`. It inserts an audit row with action 'clear' and changed_fields set to the 7 column names, then returns 204. A repeat call does the same. An out-of-tree id returns 404 and writes 0 audit rows.

Concurrency: last write wins. **GET /franchisees** (repo.ts:49) is unchanged.

### Events
`franchisee.contact_updated` / `franchisee.contact_cleared`.

Payload keys: `event, event_id, occurred_at, franchisor_id, franchisee_id, actor_role, schema_version(=1)`, plus:
- `fields_changed|fields_cleared` (column names)
- `has_phone`
- `has_full_address`: line1, city, region, postal_code and country are all non-null.

actor_role is derived from the tenant type. A franchisor tenant gives 'franchisor', a location tenant gives 'franchisee_owner', and 'portfolio' is never emitted. No contact values appear in the payload. postal_code is excluded on e.franchisee as a deliberate exception to event-taxonomy.md.

### Data inventory
All rows are stored in `franchisees` (PGlite) and entered via the API by the location or its franchisor.

| field | class | purpose | lawful basis | retention | deletion | export |
|---|---|---|---|---|---|---|
| phone | pii | franchisor-to-location contact; A7 | contract/legitimate interest — hypothesis pending Q-I1 | life of franchisee row or until clear; no automatic expiry (no offboarding flow exists; PM follow-up: offboarding must call clear) | DELETE /franchisees/:id/contact | GET /franchisees/:id |
| address_line1 | pii | postal contact, location identity | same | same | same | same |
| address_line2 | pii | same | same | same | same | same |
| address_city | pii | same | same | same | same | same |
| address_region | pii | same, later region rollups | same | same | same | same |
| address_postal_code | pii | postal contact, A5 routing input | same | same | same | same |
| address_country | pii | disambiguates formats | same | same | same | same |
| contact_updated_at | internal | change tracking | same | life of row | dropped by down | GET (updated_at) |
| franchisee_contact_audit.* | internal | audit of who changed which fields (names only) | same | life of franchisee row | dropped by down only | not exported |

**Residency:** demo data lives in local embedded PGlite with no cross-border transfer. The production region is an open question.

### Backup, restore, rollback
- **Tier A:** there are no backups (nfr-baseline.md:46), so a clear is complete.
- **Production (hypothesis, nfr-baseline.md:43-44):** cleared values persist in daily snapshots for up to 35 days and in monthly snapshots for up to 7 years. That snapshot figure is not a retention period for contact data.
- **Restore risk (G2, recorded and not mitigated):** a restore rewinds `franchisee_contact_audit`, so this change provides no replay of clears made after the snapshot. A restore can reinstate cleared PII.
- **Production RPO:** production must extend WAL/PITR to franchisees to meet RPO ≤ 1 h. WAL/PITR plus a restore drill are Tier B preconditions.
- **Rollback:** revert the route code first or together with the down. The down permanently destroys all contact values and all audit rows. Tier A RPO for contact data on rollback is unbounded. RTO is the DDL time only.

### Release control
There is no flag. A P25 waiver is held by Alex ze PM until F18.

### NFR budgets (hypotheses)
- PATCH and DELETE contact: p95 ≤ 200 ms, including the audit insert.
- GET /franchisees/:id: p95 ≤ 100 ms.
- Measured on 1,000 seeded franchisees with 20 warm-up and 200 sequential requests.
- Ratchet: ≤ 10% worse than the POST /franchisees base.
