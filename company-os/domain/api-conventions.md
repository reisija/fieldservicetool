---
type: domain
critical: true
applies-to: [api, tenancy, integration, ui]
owner: Alex ze PM
source:
  - demo-app/src/server.ts
  - demo-app/src/tenancy/routes.ts
  - demo-app/src/tenancy/repo.ts
  - demo-app/src/tenancy/validate.ts
  - openspec/specs/tenant-api/spec.md (A1, archived add-tenant-hierarchy)
  - openspec/specs/http-server/spec.md (A1)
  - company-os/CONSTRAINTS.md (C-A1)
  - company-os/analytics/event-taxonomy.md
reviewBy: 2027-03-01
status: draft
confidence: sourced
---
# API conventions (demo app)

These rules describe the HTTP API as it is built on `main` (A1). The frozen A1 acceptance tests enforce most of them, so a spec that breaks one breaks a frozen test. To change a rule, say so in readiness `contractRisks` and get an audited amendment at G3 (doc 04 §3).

| ID | Rule | Where it is enforced today |
|---|---|---|
| `api.case` | JSON keys in requests and responses are camelCase (`portfolioId`, `franchisorId`, `postalCode`). DB columns stay snake_case (`portfolio_id`) and are mapped in the module's repo layer (`toFranchisor` in `src/tenancy/repo.ts`). Analytics event properties are snake_case by design ([[analytics/event-taxonomy]]: `event_id`, `occurred_at`). So: API JSON = camelCase; DB columns and analytics event properties = snake_case. | `src/tenancy/repo.ts`; A1 tests 1, 7 (item keys); the spec-time `api-case` check |
<<<<<<< ours
| `api.errors` | An error response is a JSON object `{"error":"<code>"}` with one lower snake_case code. Codes in use: `not_found` (404), `invalid_json`, `invalid_body`, `tenant_required`, `tenant_invalid` (400), `internal` (500). Field validation errors use `{"errors":[{"field","code"}]}`, with `field` a camelCase path such as `address.postalCode` (added by A9: `e164`, `required_with_address`, `too_long`, `iso_alpha2`, `required`). Use one of these two shapes; any other shape is new and must be listed in `contractRisks`. | `src/server.ts`, `src/tenancy/validate.ts`; A1 tenant-api spec |
=======
| `api.errors` | An error response is a JSON object `{"error":"<code>"}` with one lower snake_case code. Codes in use: `not_found` (404), `invalid_json`, `invalid_body`, `tenant_required`, `tenant_invalid` (400), `internal` (500). A2 adds four 409 codes: `invalid_state` (the transition or write is not allowed from the row's status), `overpayment` (net paid would exceed `totalCents`), `over_refund` (refunds would exceed the payment's amount), `idempotency_key_conflict` (a `clientKey` reused with different fields). There is no field-level error shape on `main`. A change that needs one (for example `{"errors":[{"field","code"}]}`) introduces a new shape and must list it in `contractRisks`. | `src/server.ts`, `src/tenancy/validate.ts`; A1 tenant-api spec |
>>>>>>> theirs
| `api.tenancy-404` | A row outside the caller's tenant, an unknown parent, and an RLS denial (42501) or FK failure (23503) all return 404 `{"error":"not_found"}` with byte-identical bodies. Never 403: the response must not reveal that the row exists. A list outside the tenant is 200 `[]`. | `src/tenancy/routes.ts`, `repo.ts` `isDenied`; A1 tenant-api spec |
| `api.tenant-header` | The caller is the `x-tenant-id` header (a placeholder for real auth). Missing or empty → 400 `tenant_required`; not an anchored uuid (case-insensitive, one header) → 400 `tenant_invalid`. Both are checked before any DB call. Role headers are ignored. | `src/tenancy/validate.ts` `checkTenant` |
| `api.body` | A create body is a whitelist: exactly the expected keys, checked before any visibility check and before any DB call. Anything else → 400 `invalid_body`. Malformed JSON → 400 `invalid_json`. | `validate.ts` `checkCreateBody`; `server.ts` `readJson` |
| `api.status` | 200 for reads, 201 with the created object for creates, 200 with the updated object for state transitions (A2: `POST /jobs/:id/complete`, `/invoices/:id/issue`, `/invoices/:id/void`), 409 for conflicts, 404 for unknown routes and invisible rows, 500 `{"error":"internal"}` for any unhandled error. The 500 body never echoes the error message. | `server.ts`; A1 http-server spec |
| `api.content-type` | Every `route()` handler answers `application/json` via `sendJson`. A0 (in flight, not on `main`) adds a separate `page()` map for HTML/JS routes with an explicit `contentType`; page routes are not JSON API routes. | `server.ts` `sendJson`; A0 worktree `server.ts` |
| `api.routes` | JSON API routes are registered with `route(method, path, handler)`, one `register<Module>Routes(route)` per module. `listRoutes()` returns the JSON API route keys (`"GET /franchisors"`), and the frozen A1 route-coverage test (`add-tenant-hierarchy.16`) asserts that this set minus `GET /health` equals its `COVERED` list. Adding a JSON route therefore changes a frozen test: list it in `contractRisks` and ask for an audited amendment of that test, or register it where `listRoutes()` does not list it only if it is not a tenant-scoped JSON route. | `server.ts` `listRoutes`; `test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts` |
| `api.names` | Resource paths use the public API vocabulary (leads, contacts, jobs, invoices, payments) and plural nouns (`/franchisors`). | CONSTRAINTS C-A1 |

## How seats use this file
- **Architect** names the rule IDs a proposed endpoint touches.
- **Spec writer** writes response and request keys in camelCase in scenarios and tests, and lists every rule it must bend in `readiness.contractRisks`.
- **Reviewer** treats a diff that breaks a rule here without a G3-approved contract risk as blocking.
- **Engine**: after the spec writer returns, the deterministic `api-case` check scans the acceptance tests and spec deltas for snake_case JSON keys and fails readiness on a hit (doc 03 §4).
