---
template: intent@1
target: demo-app
profile: standard
labels: [money, tenancy]
job: job.franchisee-owner.get-paid
desiredOutcomes: [job.franchisee-owner.get-paid.o1, job.franchisee-owner.get-paid.o2, job.franchisee-owner.get-paid.o5]
overrides: {"budget": {"maxUsd": 20}, "council": {"seats": ["pm", "architect", "skeptic", "ux", "analytics", "nfr", "money"]}}
---
# Jobs and invoices per location

## Problem
A location can't record the work it does or the money it is owed. The app has tenants (A1) and location contact details (A9), but no jobs, invoices, or payments. So there is no recorded revenue anywhere in the system. Royalties (A3), period close (A4), and the network rollup (A6) all need revenue that comes from recorded work, not from numbers a location types in later. When this money data is added, it has to be exact and safe to retry. A payment recorded twice, a total stored as a float, or a money change with no audit entry would make every later royalty number wrong or impossible to explain.

## Who is affected
franchisee-owner, office-staff, technician, franchisor

## Evidence
- No customer evidence. This is a demo scaffold change. The personas in `company-os/customers/personas/` and the job maps in `company-os/customers/jobs/` are hypotheses, not evidence.
- docs/08-demo-app-and-backlog.md §3 item 2: create and complete a job, issue an invoice, record a payment. Labels `money`, `tenancy`. Key NFRs: integer cents, idempotent payment recording, audit trail. §2 domain model: a franchisee performs jobs, one invoice per job, an invoice is settled by payments.
- Public product pages (cited in `company-os/domain/money.md`): invoices are generated from completed jobs, payments are matched to invoices, and payments feed royalty reporting (https://getserviceminder.com/platform/pay).
- `company-os/domain/money.md` rules M1–M8 (inferred, `confidence: inferred`, not confirmed by a finance stakeholder). `company-os/semantic/metrics.yaml` defines `m.invoiced_revenue` (issued or paid invoices, by issue date, net of voids) and `m.jobs_completed`.
- Current code on `main`:
  - `demo-app/migrations/0002_tenancy.sql` and `demo-app/src/tenancy/*` (A1): the portfolio → franchisor → franchisee tree, forced RLS, `withTenant`, and 404-not-403.
  - `demo-app/migrations/0003_franchisee_contact.sql` (A9): `-- class:` tags on every column, and an append-only audit table with RLS that the `app` role may only select and insert.
  - `demo-app/src/server.ts` (A0): JSON API routes through `route()` and page routes through `page()`.
- `company-os/domain/api-conventions.md`: camelCase JSON, `{"error":"<code>"}` error shapes, whitelist bodies, 201 on create, and `listRoutes()` checked by a frozen test.

## Job and desired outcomes (optional)
Job: `job.franchisee-owner.get-paid` (hypothesis). Steps touched: Locate (completed jobs not yet invoiced), Prepare (invoice total in cents), Confirm (issue), Execute (record payment), Modify (void).
- `job.franchisee-owner.get-paid.o1`: less time from job completed to invoice issued. Metric: none yet.
- `job.franchisee-owner.get-paid.o2`: a retried payment is never recorded twice. Enforced by tests, not measured.
- `job.franchisee-owner.get-paid.o5`: invoiced revenue agrees with what the owner sees. Metric: `m.invoiced_revenue`.

The technician map `job.technician.complete-job-on-site` (step Conclude, outcome o2, `m.jobs_completed`) also applies to job completion and retry behaviour. The UX seat may use it for API edge states only.

## Success metric (draft)
- A location can take a job from created to completed to invoiced to paid through the API, with every amount in integer cents.
- Retrying a payment with the same client key records it exactly once.
- Every money write has a matching audit entry.
- Leak tests show that no other tenant can read or write any of it.
- `m.invoiced_revenue` computed from the new tables matches its definition in `company-os/semantic/metrics.yaml`.

## Constraints
- **Scope of the flow.**
  - Create a job for a location, then mark it complete.
  - Create an invoice for a completed job, with at least one line, and issue it.
  - Record a payment against an issued invoice. Void an issued invoice.
  - The council decides the exact fields, line shape, and state names. They must fit M2: `draft → issued → paid`, or `issued → void`, one invoice per job.
- **Money rules** (`company-os/domain/money.md`, constitution):
  - **M1:** integer cents in storage, API, and tests. No floats or decimal strings.
  - **M3:** payment recording is idempotent on a client-supplied key. The council decides whether job completion is idempotent too (the money seat asks for it).
  - **M4:** overpayment is rejected.
  - **M5:** a deposit is a payment with `kind=deposit` taken before the job completes.
  - **M6:** the app records payments only. No card numbers, no card data, no processor calls.
  - **M7:** every write to money data writes an audit entry.
  - **M8:** no tax or surcharges in totals.
  - Invoice totals are derived from their lines, not entered separately.
- **Audit.** Follow the A9 pattern: an append-only audit table with forced RLS, where `app` may select and insert but not update or delete. Unlike A9, a money audit row records the amounts and the state change, because that is what makes a royalty line explainable later (rule R7).
- **Tenancy** (rules T1–T3, `company-os/domain/rules/tenancy.md`):
  - Every new table has a tenant key and forced RLS with policies. All queries go through `withTenant` and `ctx.db`.
  - A location reads and writes only its own jobs, invoices, and payments.
  - Its franchisor reads them and does not write them (T3).
  - Rows outside the tenant return 404 `not_found` with identical bodies, never 403.
  - The council and G2 decide what a portfolio-level caller may read (T4 says aggregates only).
- **Module boundary.** One new module under `demo-app/src/`, for example `src/invoicing/`, with no direct access to another module's tables (constitution, C-A2). Expose a read function for later modules. A3 reads invoices and payments through it, not through SQL on these tables.
- **Do not create `demo-app/src/royalty.ts`.** Its existence switches on the parity gate in `scripts/check.ts`. That belongs to A3.
- **Data classes.** Every new column carries a `-- class:` tag, as in 0003. No end-customer personal data is stored: no names, emails, phones, or service addresses, and no free-text notes. A job or invoice line may have a short description. The council decides whether that description is a PII risk.
- **Known contract risks.** Each goes in `readiness.contractRisks` and needs an audited amendment at G3.
  - **Route coverage.** New JSON routes change `listRoutes()`, which breaks the frozen route-coverage test `test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts` (its `COVERED` list). That needs an audited amendment of a protected test.
  - **New error codes.** Codes such as an invalid state transition, overpayment, or an idempotency-key conflict are not in the current `api.errors` set. Each new code, and any field-level error shape, must be listed. Prefer a single `{"error":"<code>"}` with new codes over a new shape.
  - **Migrations.** A new forward migration `0004_*` plus a written rollback (`0004_*.down.sql`, as in 0003). It must apply and roll back cleanly on a database that holds A1 and A9 data, and it must not alter `franchisees` or the A9 audit table.
  - **Status codes.** A state conflict (for example paying a void invoice) has no status code in the conventions yet. The council proposes one (409 or 400) and lists it.
- **Gate.** `cd demo-app && npm run check` passes, including the tenancy check. The builder never edits protected paths: `demo-app/legacy/`, `demo-app/test/parity/`, existing `test/acceptance/*` files except through an audited amendment, and `bench/`.

### PM decisions (Alex ze PM, 2026-12-07)
- **Refunds are in scope for A2**: a recorded refund (integer cents, idempotent, audited) against an issued, paid invoice, recorded in the period it is recorded (royalty rule R4). A3 only reads them.
- **Portfolio-level callers see aggregates only** (totals per franchisor or franchisee), never job or invoice rows (tenancy rule T4).
- **No free-text line descriptions** in A2: invoice lines carry an item code and amounts only, so no personal data is stored and the privacy seat isn't needed. Free text is a later `pii` change.

## Out of scope
- Any UI. Job and invoice pages are a separate page change later, and no nav links are added in this change.
- Royalty calculation, royalty plans, and royalty periods (A3). Period close and invoice locking (A4).
- Credit notes (separate documents). Refunds are in scope (see PM decisions).
- Real payment processing: cards, ACH, wallets, Scan to Pay, PCI scope, and payment provider webhooks (M6).
- Tax, surcharges, discounts, and multi-currency.
- End-customer contacts and leads (`e.contact`, A5), scheduling and dispatch, quotes and proposals, checklists, photos, and offline sync.
- Authentication beyond the `x-tenant-id` placeholder.
- Edits to issued invoices. A wrong invoice is voided and replaced.
