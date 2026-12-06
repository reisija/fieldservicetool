---
owner: Alex ze PM
source: docs/16-sdd-concept-coverage.md §4
reviewBy: 2027-03-01
---
# Constitution

Every agent prompt starts with this page. Changing it is a `thorough` change with a benchmark re-run (P18).

## Stack and architecture
- TypeScript on Node 23, run without a build step. Zero dependencies unless a change justifies one.
- Demo app: REST over `node:http`, PGlite (embedded Postgres), SQL migrations in `demo-app/migrations/`.
- Modular boundaries: one module per domain area under `demo-app/src/`. No cross-module table access.

## Non-negotiables
- **Tenancy.** Every table has row-level security enabled and forced, with at least one policy. Tenant queries run only through `withTenant`, as the `app` role, never as the superuser.
- **Money.** Integer cents everywhere. One rounding point per calculation, half-up, documented in the spec.
- **No secrets** in code, tests, fixtures, or prompts.
- **Audit** every change to money data.

## Quality bar
- Tests come from the spec's scenarios. A scenario without executed evidence is UNVERIFIED (P15).
- Code health can't get worse than base (P13). Prefer small diffs inside the work order's allowed paths.
- The parity oracle in `demo-app/legacy/` is never read or edited by the builder (P9). Protected acceptance tests are never edited (P10).

## Process
- Agents return artifacts. Only the engine changes state (P1).
- The author is never the reviewer (P8).
- If a fact is missing, abstain with a question. Never guess (P11).
