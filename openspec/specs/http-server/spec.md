# http-server Specification

## Purpose
TBD - created by archiving change add-tenant-hierarchy. Update Purpose after archive.
## Requirements
### Requirement: Every registered route is covered by the leak suite
`src/server.ts` SHALL export `listRoutes()` returning a copy of the registered route keys, and the set minus the literal `GET /health` MUST equal {`GET /franchisors`,`POST /franchisors`,`GET /franchisees`,`POST /franchisees`}, each answering its happy path with a status other than 404.

#### Scenario: Route set equals covered set and routes are live
- **WHEN** `listRoutes()` is read after importing `src/server.ts`, and each covered route's happy path is called on a fixture P1{A}
- **THEN** the set equality holds, `GET /health` is present, pushing onto the returned array does not change a later `listRoutes()` result, and the statuses are 200, 201, 200, 201

### Requirement: Internal errors do not echo messages
An unhandled handler error SHALL produce status 500 with body exactly `{"error":"internal"}`.

#### Scenario: Thrown error message is not echoed
- **WHEN** a test-only route registered through `route()` throws `new Error('secret-detail')`
- **THEN** the response is 500, the body is exactly `{"error":"internal"}`, and it does not contain `secret-detail`

### Requirement: No raw database access outside withTenant
No file under `demo-app/src/` SHALL contain a line matching `\bdb\.(query|exec|transaction)\s*[(<]` or `\bdb\.sql\b`, except the exact trimmed lines allowlisted by file: the 4 lines in `src/db.ts` (`migrate`/`withTenant`) and `await db.query('select 1');` in `src/server.ts`.

#### Scenario: Static scan finds no offenders
- **WHEN** every `.ts` file under `demo-app/src/` is scanned, and `src/tenancy/routes.ts` exists and the `src/tenancy/` module contains `withTenant(`
- **THEN** there are 0 matching lines outside the allowlist

