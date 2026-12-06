---
type: policy
pack: accessibility
owner: PM-ABC
source:
  - docs/12-governance-traceability.md §9
  - company-os/nfr-baseline.md#accessibility
  - https://www.w3.org/TR/WCAG22/
  - DESIGN.md
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Policy pack: accessibility

Applies when the change has the label `ui` (P23). Target: **WCAG 2.2 AA** for demo-app pages and the control plane. This is our target, not a claim ServiceMinder makes.

| Rule | Requirement | Stage | Check |
|---|---|---|---|
| `accessibility.states` | design.md lists **UX states** for each new screen: empty, error, loading | spec (readiness) | deterministic (section present) + ux reviewer |
| `accessibility.tokens` | No hard-coded colors outside DESIGN.md tokens | verify | deterministic (token lint) |
| `accessibility.labels` | Every form control has a label, and every image has alt text | review | reviewer-judged (ux) |
| `accessibility.keyboard` | Every action works by keyboard, with a visible focus | review | reviewer-judged (ux) |
| `accessibility.contrast` | Text contrast meets AA. Token pairs are checked once in DESIGN.md. | review | reviewer-judged (ux) |
| `accessibility.axe` | An automated axe scan passes | verify | **deferred** until a headless browser exists (Q-I4) |

A violation blocks the stage (doc 12 §4). Findings are filed with reviewer `accessibility`.
