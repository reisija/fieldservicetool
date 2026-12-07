---
template: intent@1
target: demo-app
profile: thorough
labels: [money]
job: job.franchisor.close-royalty-period
desiredOutcomes: [job.franchisor.close-royalty-period.o1, job.franchisor.close-royalty-period.o3]
overrides: {"budget": {"maxUsd": 30}}
---
# Royalty calculation with legacy parity

## Problem
A franchisor can't get a royalty figure out of the system. Once A2 ships, each location's invoices and payments are recorded, but nothing turns them into what the location owes its franchisor for a period. Franchisors otherwise rebuild that number in a spreadsheet from self-reported revenue. It leaks money, it can't be traced back to the work behind it, and it carries legal weight in franchise disclosure (Item 19). The calculation must come from invoices recorded in the system. It must also produce exactly the amounts the current system produces, because a rewrite that changes royalties by a cent breaks trust with every location. The likely failure is a result that looks right and is wrong, for example rounding in the wrong place. So the bar is exact parity with the legacy behaviour, not "close enough".

## Who is affected
franchisor, franchisee-owner

## Evidence
- No customer evidence. This is a demo scaffold change. The personas in `company-os/customers/personas/` and the job map `company-os/customers/jobs/franchisor-close-royalty-period.md` are hypotheses, not evidence.
- docs/08-demo-app-and-backlog.md §3 item 3 and §4: compute royalties per period from recorded invoices and match the legacy oracle exactly. Labels `money`, profile `thorough`. Key NFRs: rounding rules, refunds and credits, parity on 100% of fixtures, explainable line items. §3 marks it as the showcase.
- Public sources (cited in `company-os/domain/rules/royalty.md`):
  - royalties computed from recorded work, "with contractual minimums built in" (question 4, https://getserviceminder.com/10-questions-to-evaluate-your-operations-software-for-2027/);
  - running totals update automatically (https://getserviceminder.com/use-cases/franchisors).
- `company-os/domain/rules/royalty.md` R0–R7. These rules are written by us for the demo, marked `draft, unreviewed` and `confidence: inferred`, and are not the oracle. R4 and R5 are explicit hypotheses.
- `company-os/semantic/metrics.yaml`: `m.royalty_base` (no rounding) and `m.royalty_due` (one half-up rounding, then the minimum).
- The constitution: integer cents, one rounding point per calculation, half-up, documented in the spec.
- The parity oracle exists in `demo-app/legacy/`. It is hand-authored from public rules plus edge cases (OPEN-QUESTIONS Q-D2). Its contents are not part of this intent (P9).
- `demo-app/scripts/check.ts`: once `demo-app/src/royalty.ts` exists, `npm run check` runs the parity suite in `demo-app/test/parity/`. It reports only `fixture <id>: <typed verdict>` (`demo-app/scripts/parity.ts`).

## Job and desired outcomes (optional)
Job: `job.franchisor.close-royalty-period` (hypothesis). Steps touched: Define (the royalty plan: rate and minimum), Locate (the period's invoices and refunds), Confirm (review the computed royalty). Execute (close) is A4.
- `job.franchisor.close-royalty-period.o1`: a location's royalty due never differs from the amount computed from its recorded invoices. Metric `m.royalty_due`, checked against the parity oracle.
- `job.franchisor.close-royalty-period.o3`: every royalty line traces back to the invoices behind it. Metric `m.royalty_base`, checked by tests (R7), not measured.

## Success metric (draft)
- The parity suite passes on 100% of fixtures, and `npm run check` is green.
- Every computed royalty line cites the invoice IDs (and refund IDs, if any) behind it.
- A franchisor can read the computed royalty for each of its locations for a period. A location can read only its own.

## Constraints
- **Parity is the acceptance bar.**
  - The calculation must match the legacy oracle on 100% of fixtures. A partial match is a failure.
  - The builder is oracle-blind (P9). It never reads `demo-app/legacy/` or `demo-app/test/parity/`, and it never edits them (P10).
  - A parity failure reports only which fixture failed and a typed verdict (`mismatch-rounding`, `mismatch-sign`, `missing-line`, `extra-line`). Fixes come from the spec and the domain rules, never from guessing or reverse-engineering expected values.
  - If a rule is ambiguous, the seat abstains with a question (P11).
- **Where the code lives.** The royalty calculation lives in `demo-app/src/royalty.ts`, because the parity gate keys on that file. The parity suite fixes the interface it calls. The spec must match that interface exactly. The spec writer gets the interface as a signature, with no values. If it isn't in the spec pack, they abstain.
- **Rules** (`company-os/domain/rules/royalty.md`, `company-os/semantic/metrics.yaml`, constitution):
  - **R1, base:** issued or paid invoice totals in the period, minus refunds recorded in the period. Integer cents, no rounding.
  - **R2, due:** `round_half_up(base × rate_bps / 10000)`, then `max(due, minimum_cents)`.
  - **R3:** one rounding point per franchisee per period. Never round per invoice or per line and then sum.
  - **R4:** a refund reduces the base of the period in which it is recorded (hypothesis).
  - **R5:** a negative base gives due = minimum (hypothesis).
  - **R7:** every royalty line cites the invoices behind it.
  - **Arithmetic:** integer arithmetic only. No floats, not even in intermediate steps.
  - The spec states the rounding point and the period rule in writing.
- **Data dependency on A2.** Read invoices, payments, and refunds through the invoicing module's read function from A2, not with SQL on A2's tables (constitution, C-A2). If A2 has no such function, or doesn't record refunds, that is a blocking gap at framing. Don't work around it.
- **Royalty plan.** A franchisor sets a rate (`rate_bps`) and a minimum (`minimum_cents`) for its locations. Writing a plan is a brand-level write (T3). A location may read its own plan and never write it. The council decides whether a plan belongs to the franchisor with per-location overrides, or to each location.
- **Tenancy.** New tables have a tenant key, forced RLS, and policies, and all access goes through `withTenant`. Royalty data for another franchisor's locations returns 404 `not_found` (A1 conventions).
- **Audit.** Every write to money data (plans, and any stored royalty lines) writes an audit entry (M7), using the A2 money-audit pattern.
- **Known contract risks.** Each goes in `readiness.contractRisks` and needs an audited amendment at G3.
  - **Parity gate switches on.** Creating `src/royalty.ts` turns the parity gate on for every later change. The gate fails if `test/parity/` has no tests.
  - **Route coverage.** New JSON routes, for plans and for reading a period's royalty, break the frozen route-coverage test `test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts`. That needs an audited amendment.
  - **New error codes.** For example an unknown period, no plan for a location, or an invalid rate. They extend `api.errors`. Prefer `{"error":"<code>"}` with new codes over a new shape.
  - **Migrations.** A new forward migration (royalty plans, plus periods and lines if the council stores them) with a written rollback. It must apply and roll back on a database that holds A1, A9, and A2 data, and it must not alter A2's tables.
  - **Frozen A2 tests.** A change to A2's read function or tables would touch A2's frozen acceptance tests. Avoid it, or list it.

### PM decisions (Alex ze PM, 2026-12-07)
- **Royalty rules R1–R7 are confirmed by the PM for the POC** and labelled hypotheses pending a finance review. If the parity gate shows the legacy system behaves differently, that disagreement is a finding for G4, not something to hide.
- **Parity interface (signature only, no values):** `src/royalty.ts` exports `computeRoyalty({ plan: { rateBps, minimumCents?, capCents? }, invoices: [{ id, amountCents, refundCents?, creditCents? }] }) → { netCents, royaltyCents }`. This is the K0 contract the parity suite calls.
- **Royalty plan per franchisor, monthly periods** (calendar month by the date the invoice is issued). Per-location overrides and annual minimums are later changes.
- **Refunds come from A2's records** (A2 owns refund recording); A3 never writes invoicing data.

## Out of scope
- Closing a period, locking invoices, and adjustment lines with franchisor approval (A4, R6).
- Any UI, including royalty statements or a franchisor review page. These are a separate page change later.
- Collecting royalties: ACH, invoicing the franchisee for royalties, and payment of royalties.
- Tax on royalties. Marketing or brand funds and other fees beyond the royalty.
- Tiered or sliding-scale rates, annual minimums, and per-year true-ups, unless the finance stakeholder confirms they are needed for parity.
- Editing the parity oracle or its fixtures, and adding fixtures. Fixtures are human-owned and protected (P2, P9).
- Network rollups and benchmarking (A6).
