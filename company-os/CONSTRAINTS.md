---
type: constraints
critical: true
owner: Alex ze PM
source:
  - company-os/constitution.md
  - docs/01-context-research.md §1
  - docs/02-product-spec.md (NFR-1..NFR-7)
  - docs/04-workflow-state-machine.md §4 (P9, P10)
  - https://getserviceminder.com/platform/integrations
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Constraints (demo app)

The [[constitution]] wins on any conflict. This file adds constraints the constitution doesn't spell out.

| ID | Constraint | Source |
|---|---|---|
| C-T1 | Tenancy rules T1–T7 in [[domain/rules/tenancy]] | constitution; doc 01 §1 |
| C-M1 | Money rules M1–M8 in [[domain/money]], royalty rules in [[domain/rules/royalty]] | constitution |
| C-A1 | REST + JSON. Resource names follow the public API vocabulary: leads, contacts, jobs, invoices, payments | https://getserviceminder.com/platform/integrations |
| C-A2 | One module per domain area under `demo-app/src/`; no cross-module table access | constitution |
| C-D1 | Data: synthetic only. No real customer, franchisee, or brand names in fixtures, prompts, or docs | AGENTS.md |
| C-D2 | No secrets in code, tests, fixtures, or prompts (NFR-7) | constitution |
| C-P1 | Builder never reads `demo-app/legacy/` (P9) and never edits protected tests (P10) | doc 04 §4 |
| C-R1 | Local only: Node 23, PGlite, no Docker for Tier A (NFR-1) | doc 02 |
| C-X1 | Real stack differs: the real rebuild is a TypeScript modular monolith on Postgres with GraphQL and Azure (inferred from job posts, doc 01 §1). The demo uses REST and PGlite to stay local | doc 01 §1 |
