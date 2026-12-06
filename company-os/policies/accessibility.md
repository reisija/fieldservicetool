---
type: policy
pack: accessibility
owner: Alex ze PM
source:
  - docs/12-governance-traceability.md §9
  - company-os/nfr-baseline.md#accessibility
  - https://www.w3.org/TR/WCAG22/
  - DESIGN.md
  - demo-app/DESIGN.md
  - docs/08-demo-app-and-backlog.md §1.1
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Policy pack: accessibility

Applies when the change has the label `ui` (P23). Target: **WCAG 2.2 AA** for demo-app pages and the control plane. This is our target, not a claim ServiceMinder makes.

| Rule | Requirement | Stage | Check |
|---|---|---|---|
| `accessibility.states` | design.md lists **UX states** for each new screen: empty, error, loading | spec (readiness) | deterministic (section present) + ux reviewer |
| `accessibility.tokens` | No hard-coded colors outside the pinned design system's tokens: `DESIGN.md` for the control plane, `demo-app/DESIGN.md` for the demo app (profile `templates.design`, `templates.design-demo-app`) | verify | deterministic (token lint) |
| `accessibility.labels` | Every form control has a label, and every image has alt text | review | reviewer-judged (ux) |
| `accessibility.keyboard` | Every action works by keyboard, with a visible focus | review | reviewer-judged (ux) |
| `accessibility.contrast` | Text contrast meets AA. Base token pairs are checked once in each DESIGN.md. | review | reviewer-judged (ux) |
| `accessibility.overlay` | Every brand overlay in `company-os/brands/*.design.md` (a) sets only the tokens its base lists as `overridable` (`--color-brand-*`, `--font-*`), (b) names an `extends` version that exists, and (c) keeps every text pair it produces at WCAG AA (4.5:1 body text, 3:1 for focus rings and large text) against the base background and surface, in light and dark. Runs on every `ui` change and on any change that touches an overlay. | verify | deterministic (token parser plus WCAG relative-luminance formula, no browser) |
| `accessibility.axe` | An automated axe scan passes | verify | **deferred** until a headless browser exists (Q-I4) |

A violation blocks the stage (doc 12 §4). Findings are filed with reviewer `accessibility`.
