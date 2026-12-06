## Data model (`demo-app/migrations/0002_tenancy.sql`)
```sql
create table portfolios (id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz not null default now());
create table franchisors (id uuid primary key default gen_random_uuid(), portfolio_id uuid not null references portfolios(id), name text not null, created_at timestamptz not null default now(), unique (id, portfolio_id));
create table franchisees (id uuid primary key default gen_random_uuid(), franchisor_id uuid not null, portfolio_id uuid not null, name text not null, created_at timestamptz not null default now(),
  foreign key (franchisor_id, portfolio_id) references franchisors(id, portfolio_id));
-- enable + force RLS on all three
-- t := nullif(current_setting('app.tenant_id', true), '')::uuid
-- portfolios  SELECT using (id = t)                                  ; no INSERT policy
-- franchisors SELECT using (t in (id, portfolio_id))                 ; INSERT with check (portfolio_id = t)
-- franchisees SELECT using (t in (id, franchisor_id, portfolio_id))  ; INSERT with check (franchisor_id = t)
revoke update, delete on portfolios, franchisors, franchisees from app;
revoke insert on portfolios from app;
```
Migration 0001 sets `ALTER DEFAULT PRIVILEGES`, which grants SELECT, INSERT, UPDATE and DELETE on every new table to `app`. The revokes are required: without them an UPDATE matching no policy succeeds on 0 rows instead of failing with 42501. `nullif` matters because PGlite uses one connection: after a `withTenant` transaction ends, `current_setting('app.tenant_id', true)` returns `''`, which must mean no tenant. No policy has a subquery, references its own table, or reads `app.role`, so policies cannot recurse and no SECURITY DEFINER function exists. The caller's tier is never looked up: a row is visible when `t` equals its own id or an ancestor column. FK (RI) checks bypass RLS, so the composite FK only protects against drift. Clients never supply ids or `portfolio_id`.

## Module `demo-app/src/tenancy/`
- `routes.ts`: `export function registerTenancyRoutes(route: (m: string, p: string, h: Handler) => void): void`. Imports only `type Handler` from `../server.ts`, so there is no runtime import cycle and no TDZ on `const routes` (G2 S-2).
- `validate.ts`: anchored uuid regex `/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`. Checks, in order, all before any db call:
  1. Header: missing or empty → 400 `tenant_required`; regex miss → 400 `tenant_invalid` (PM-ratified names). Node joins a duplicated header as `'a, b'`, which misses the anchored regex.
  2. Body is a non-null, non-array object.
  3. Exact key whitelist: `{name, portfolioId}` on /franchisors, `{name, franchisorId}` on /franchisees.
  4. `name` is a non-empty string.
  5. Parent id matches the uuid regex.
  Failures in steps 2-5 return 400 `invalid_body`.
- `repo.ts`: SQL runs only on `tx` inside `withTenant(ctx.db, { tenantId }, ...)`, never passing `role`. Handlers reach the DB only through `ctx.db` (PM-accepted; the acceptance tests count calls on that handle).
  - create franchisor: `insert into franchisors (portfolio_id, name) select id, $2 from portfolios where id = $1 returning id, name, portfolio_id`
  - create franchisee: `insert into franchisees (franchisor_id, portfolio_id, name) select id, portfolio_id, $2 from franchisors where id = $1 returning id, name, franchisor_id, portfolio_id`
  - 0 rows returned → 404 `{error:'not_found'}`.
- Error mapping (G2 S-1, minimal): try/catch wraps `await withTenant(...)`, outside the callback, so the transaction has rolled back before mapping. `e.code === '42501'` or `'23503'` → 404 `{error:'not_found'}`; every other error is rethrown to the generic 500. PM verified on @electric-sql/pglite 0.6.1 that errors expose the SQLSTATE as `e.code`. No mapping for 23505/23502/22P02; they are unreachable after validation and server-generated ids, and if reached they are a 500 and a test failure.
- Responses: GET → 200 and an array. POST → 201 and one object. Franchisor `{id, name, portfolioId}`; franchisee `{id, name, franchisorId, portfolioId}`. Extra keys are allowed (PM-ratified); tests assert presence only.

## `demo-app/src/server.ts` (diff limited to these changes)
1. `import { registerTenancyRoutes } from './tenancy/routes.ts'`, and `registerTenancyRoutes(route);` at module scope after the `/health` registration (after `const routes` is initialized).
2. `export function listRoutes(): readonly string[] { return [...routes.keys()]; }`
3. Line 57 becomes `console.error(e); sendJson(res, 500, { error: 'internal' });`.
Review rejects any other diff to this file. No existing test under `demo-app/test/` (outside acceptance) asserts on `message` (grep confirmed).

## Seed
`demo-app/scripts/seed.ts` exports `seed(db: Db): Promise<{ portfolioId: string }>`, which inserts one portfolio as the superuser. Run directly, it opens `DATA_DIR`, runs `migrate` then `seed`, and prints the id. README documents it as required setup: until it runs, every `POST /franchisors` returns 404. Portfolio name is the builder's choice and untested.

## Static scan (G2 S-3, wide)
Pattern `\bdb\.(query|exec|transaction)\s*[(<]|\bdb\.sql\b`, applied per line. Allowlist by file and exact trimmed line:
- `src/db.ts`: `await db.exec(`, `(await db.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name),`, `await db.transaction(async (tx) => {`, `return db.transaction(async (tx) => {`
- `src/server.ts`: `await db.query('select 1');`
`ctx.db.query(` matches the pattern; `withTenant(ctx.db, ...)` does not. Reformatting these db.ts lines later requires a thorough change (PM-accepted).

## Known limitations
- An unknown tenant id returns 200 `[]` on GET and 404 on POST, so it cannot probe tenant existence; a mistyped id looks like an empty tenant. Revisit when auth lands.
- `tenancyCheck` checks only that policies exist; the leak suite and policy-text guard are the semantic guards.
- Aliasing the handle (`const d = ctx.db`) evades the static scan.

## Tests
Each acceptance file is self-contained (own fixture and helpers, no shared module) and imports relative to `demo-app/test/acceptance/`. The fixture inserts P1{A,B} and P2{C,D}, each franchisor with 2 franchisees (14 rows), as the superuser, which bypasses forced RLS. Header cases use raw `node:http` so empty and repeated headers reach the server unchanged. Each file runs in its own process, so the test-only `/__boom` route does not affect `listRoutes()` in other files.

## Rollback
`migrate()` has no down step. Roll back with a forward migration that drops the three tables, or a fresh PGlite data dir. No business data exists yet.
