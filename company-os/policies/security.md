---
type: policy
pack: security
extends: owasp-api
owner: Alex ze PM
source:
  - docs/12-governance-traceability.md §9
  - https://owasp.org/API-Security/
  - https://getserviceminder.com/platform/pay
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Policy pack: security

Applies when the change has the label `security`: auth, payments, integrations, new endpoints, or file handling (P23). It extends `owasp-api` (authorization on every route, input validation, no mass assignment).

| Rule | Requirement | Stage | Check |
|---|---|---|---|
| `security.threat-model` | design.md has a short **Threat model** (STRIDE-lite): each threat that applies, its mitigation, and its test | spec (readiness) | deterministic (section present) + security reviewer |
| `security.authz` | Every new route checks authorization and tenant scope | verify, review | deterministic (route lint) + reviewer |
| `security.audit` | `npm audit --omit=dev --audit-level=high` reports no high or critical advisories (public registry) | verify | deterministic |
| `security.secrets` | No secret in the diff, prompts, or logs (P6) | verify | deterministic (secret scan) |
| `security.input` | Inputs are validated at the boundary. Uploaded files are type- and size-checked and never executed. | review | reviewer-judged (security) |
| `security.cards` | No card data is stored. Payments are recorded only. | spec, review | reviewer-judged (security) |
| `security.dependencies` | A new runtime dependency needs a stated reason in design.md | spec, review | reviewer-judged (security) |

A violation blocks the stage (doc 12 §4).
