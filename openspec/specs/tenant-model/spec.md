# tenant-model Specification

## Purpose
TBD - created by archiving change add-tenant-hierarchy. Update Purpose after archive.
## Requirements
### Requirement: Tenant tables enforce forced row-level security
Migration `0002_tenancy.sql` SHALL create `portfolios`, `franchisors` and `franchisees` with RLS enabled and forced, at least one SELECT policy each, no policy that reads `app.role` or contains a subquery or its own table name, no policy that is literally `true`, no INSERT policy on `portfolios`, and `tenancyCheck(db)` returning `[]` after `migrate`.

#### Scenario: Tenancy gate passes after migration
- **WHEN** `migrate` runs on a fresh PGlite database and `tenancyCheck(db)` is called
- **THEN** it returns `[]`, and `pg_class` reports `relrowsecurity` and `relforcerowsecurity` true for all three tables

#### Scenario: Policy text guard
- **WHEN** `pg_policies` is read for the three tables
- **THEN** each table has a SELECT or ALL policy, no `qual` or `with_check` contains `app.role`, `select`, or its own table name, none is `true`, and `portfolios` has no INSERT or ALL policy

### Requirement: The app role cannot update, delete, or create portfolios
The `app` role MUST fail with SQLSTATE 42501 (permission denied) on UPDATE or DELETE of any tenant table and on INSERT into `portfolios`.

#### Scenario: Forbidden statements are denied
- **WHEN** inside `withTenant(db, {tenantId})` for a portfolio P1 and for a franchisor A, UPDATE and DELETE on each of the three tables and INSERT into `portfolios` are run
- **THEN** each one rejects with a permission-denied error, and the superuser counts stay 1, 1 and 1

### Requirement: No tenant context sees no rows
A transaction running as `app` with `app.tenant_id` unset or empty SHALL read 0 rows from each tenant table.

#### Scenario: No context returns zero rows
- **WHEN** after a `withTenant` call for P1 (which counts 1, 2 and 4), a new transaction runs `set local role app` without setting `app.tenant_id` and counts each table
- **THEN** every count is 0, while the superuser counts are 2, 4 and 8

### Requirement: Denormalized portfolio id cannot drift
The schema MUST reject a franchisee whose `portfolio_id` differs from its franchisor's `portfolio_id`, through the composite FK onto `franchisors(id, portfolio_id)`.

#### Scenario: Mismatched portfolio rejected
- **WHEN** the superuser inserts a franchisee with `franchisor_id = A` (under P1) and `portfolio_id = P2`
- **THEN** the insert fails with a foreign-key violation (23503) and no row is written

### Requirement: Portfolios are created only by the seed script
`demo-app/scripts/seed.ts` SHALL export `seed(db)`, which inserts one portfolio as the superuser and returns `{ portfolioId }`, while migrations insert no portfolio rows.

#### Scenario: Seeded portfolio can create a franchisor
- **WHEN** a fresh database is migrated (0 portfolios), `seed(db)` runs, and that portfolio sends POST /franchisors {name:'Brand', portfolioId}
- **THEN** `portfolioId` is a uuid, the portfolios count is 1, and the POST returns 201 with `portfolioId` equal to the seeded id

