## Why
Every later feature stores data per franchisee, but demo-app has no tenant tables. Only the flat `withTenant` helper and the RLS gate exist, so nothing stops a franchisee from reading another location or a franchisor from reading another brand. In a multi-brand portfolio that is a contract and trust failure. Isolation has to exist, with a fixed-size leak suite as evidence, before any business data is added.

## What Changes
- Add migration `demo-app/migrations/0002_tenancy.sql` with three typed tables: `portfolios`, `franchisors` and `franchisees`. Ancestor ids are denormalized onto child rows, and a composite FK `(franchisor_id, portfolio_id) -> franchisors(id, portfolio_id)` prevents drift. Every table has RLS enabled and forced, and every policy is a column comparison with no subquery and no `app.role`. `app` has no UPDATE or DELETE on any of the three tables and no INSERT on `portfolios`.
- Add module `demo-app/src/tenancy/` with four routes: `GET /franchisors`, `POST /franchisors`, `GET /franchisees` and `POST /franchisees`. Reads flow down the tree. Only the direct parent can create a child. Validation runs before any DB call. Only SQLSTATE 42501/23503 map to 404 `{"error":"not_found"}`, outside `withTenant`; every other error becomes the generic 500 (G2 S-1, minimal).
- Change `demo-app/src/server.ts` in three ways only:
  - register the tenancy routes through `registerTenancyRoutes(route)`, which avoids the TDZ cycle (G2 S-2);
  - export `listRoutes()`;
  - make the 500 body exactly `{"error":"internal"}`.
- Add `demo-app/scripts/seed.ts`, the only way to create a portfolio. It runs as the superuser and has no HTTP path. The README documents it as a required setup step.
- Add protected acceptance tests: a leak suite over a fixture of 2 portfolios × 2 franchisors × 2 franchisees, plus a route-coverage test, a no-echo 500 test, schema, policy and privilege guards, and a wide static scan for raw db access (G2 S-3).
- Out of scope: authentication, user management, billing, business entities, and UPDATE/DELETE endpoints.
