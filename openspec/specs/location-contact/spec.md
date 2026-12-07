# location-contact Specification

## Purpose
TBD - created by archiving change add-location-contact-details. Update Purpose after archive.
## Requirements
### Requirement: Contact columns on franchisees
The migration 0003_franchisee_contact.sql SHALL add the nullable, default-less columns phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country (each tagged `-- class: pii` on its `add column` line) and contact_updated_at (tagged `-- class: internal`) to franchisees, leaving every existing row with null contact fields and the tenancy check passing.

#### Scenario: Migration adds tagged nullable columns and keeps A1 rows valid
- **WHEN** all migrations are applied to a database holding A1 rows
- **THEN** each of the 8 new columns is nullable with no default, each `add column` line carries the agreed `-- class:` tag, every A1 row reads back with null contact fields, and tenancyCheck returns no problems

#### Scenario: Only contact columns are updatable by app
- **WHEN** the app role under withTenant updates name, franchisor_id or portfolio_id of a franchisee it can see
- **THEN** the statement fails with SQLSTATE 42501

#### Scenario: Database CHECKs back up validation without leaking values
- **WHEN** an invalid phone or a partial address is written directly, or updateContact in repo.ts is called with an invalid phone bypassing validate.ts
- **THEN** the direct write fails with SQLSTATE 23514, and updateContact returns {errors:[{field:'phone',code:'e164'}]} with no part of the input in stdout or stderr

### Requirement: Tenant-scoped contact read and export
GET /franchisees/:id SHALL return {id, name, franchisorId, portfolioId, contact:{phone, address:{line1, line2, city, region, postalCode, country}|null, updatedAt}} to the location, its franchisor and its portfolio, and MUST return the same 404 body as an unknown uuid to every other tenant.

#### Scenario: Tree members read the empty contact shape
- **WHEN** the location, its franchisor and its portfolio GET an A1 franchisee that has no contact data
- **THEN** each gets 200 with contact {phone:null, address:null, updatedAt:null}

#### Scenario: Leak matrix returns 404 for out-of-tree actors
- **WHEN** a sibling location, another franchisor in the same portfolio, a franchisor in another portfolio, a location in another portfolio and another portfolio call GET, PATCH (valid and invalid body) and DELETE on the target's contact, and the target's own portfolio calls PATCH and DELETE
- **THEN** every call returns 404 with a body byte-identical to the 404 for a random uuid, the target row is unchanged when read as superuser, and no audit row is written

#### Scenario: List response is unchanged
- **WHEN** a location has stored contact data and the portfolio, franchisor and location call GET /franchisees
- **THEN** every list item has exactly the keys id, name, franchisorId, portfolioId and the response contains no stored contact value

### Requirement: Audited contact edit
PATCH /franchisees/:id/contact SHALL let only the location and its franchisor replace the phone group and/or the whole address group, normalise postalCode (trim, uppercase) and country (uppercase), set contact_updated_at, write one audit row with field names only, and use last-write-wins.

#### Scenario: Location sets all fields and reads them back as export
- **WHEN** the location PATCHes phone and a full address with postalCode ' 75024 ' and country 'us'
- **THEN** the response is 200 with postalCode '75024' and country 'US', GET as location, franchisor and portfolio returns the same body, and one audit row (action 'set', all 7 field names, actor = location) holds no contact value

#### Scenario: Last write wins between location and franchisor
- **WHEN** the location PATCHes phone +15550100001 and then the franchisor PATCHes phone +15550100002
- **THEN** GET returns +15550100002 and 2 audit rows exist with actor_tenant_id location and franchisor

#### Scenario: Validation errors name the field and never echo input
- **WHEN** the location PATCHes an address without postalCode, a phone '(972) 555-0100', or a postalCode of 17 characters after trimming
- **THEN** the response is 400 with {errors:[{field:'address.postalCode',code:'required_with_address'}]}, {errors:[{field:'phone',code:'e164'}]} or {errors:[{field:'address.postalCode',code:'too_long'}]} respectively, the body contains no part of the input, and the row is unchanged

### Requirement: Audited contact clear
DELETE /franchisees/:id/contact SHALL, for the location or its franchisor, set all 7 contact columns to null, set contact_updated_at, write one audit row with action 'clear' and all 7 field names, and return 204 with an empty body on every in-tree call including on an already-cleared row.

#### Scenario: Clear is complete and idempotent
- **WHEN** the franchisor DELETEs the contact of a location with stored data and the location then DELETEs it again
- **THEN** both calls return 204 with an empty body, GET returns phone null, address null and a non-null updatedAt, all 7 columns are null as superuser, and 2 'clear' audit rows exist

#### Scenario: Audit failure rolls back the write
- **WHEN** INSERT on franchisee_contact_audit is revoked from app and the location PATCHes or DELETEs its contact
- **THEN** both return 500 {error:'internal'}, the stored contact columns are unchanged and no event is emitted

### Requirement: Audit table isolation
franchisee_contact_audit SHALL have forced RLS, be readable only by tenants in (franchisee_id, franchisor_id, portfolio_id), accept inserts only where actor_tenant_id is the current tenant and the franchisor_id and portfolio_id match a visible franchisees row, and MUST reject UPDATE and DELETE from app.

#### Scenario: Audit rows are tenant-scoped and append-only
- **WHEN** tenants read audit rows after the location edits its contact, forged inserts are attempted, and app tries UPDATE or DELETE on the audit table
- **THEN** the location, franchisor and portfolio each see 1 row, sibling and foreign tenants see 0, and every forged insert, UPDATE and DELETE fails with SQLSTATE 42501

### Requirement: No contact data in logs
The server MUST NOT write any phone or address value to stdout or stderr on success, validation failure or out-of-tree paths.

#### Scenario: Captured logs contain no contact values
- **WHEN** stdout and stderr are captured while a valid PATCH, an invalid PATCH, an out-of-tree PATCH and a DELETE run
- **THEN** the captured text contains none of '+15550100777', 'ZZTEST STREET' or '+1555BADNUM'

