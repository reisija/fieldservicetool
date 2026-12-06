---
type: org-chart
owner: Alex ze PM
source:
  - docs/10-company-os.md §2.2
  - docs/04-workflow-state-machine.md §3.1
  - company-os/org/people.json
reviewBy: 2027-03-01
status: draft
confidence: hypothesis
---
# Org chart (POC)

Proposal demo, not affiliated with ServiceMinder. The engine reads [`people.json`](people.json). This page is the human view of the same data; if they differ, `people.json` wins.

**Only Alex ze PM is real** (alias `PM-ABC`, the user acting as PM). The other 9 people are **synthetic**: invented for the demo, with no decision history, and never counted as evidence. The names and titles don't describe anyone at ServiceMinder.

```mermaid
flowchart TD
  morgan["Morgan Lee<br/>Head of Product<br/>(synthetic)"]
  alex["Alex ze PM (PM-ABC)<br/>PM, demo app<br/>(real)"]
  riley["Riley Chen<br/>PM, factory<br/>(synthetic)"]
  jamie["Jamie Ortiz<br/>Design Lead<br/>(synthetic)"]
  sam["Sam Novak<br/>VP Engineering / EM, platform<br/>(synthetic)"]
  taylor["Taylor Brooks<br/>EM, product<br/>(synthetic)"]
  kai["Kai Nakamura<br/>Senior SWE<br/>(synthetic, no twin)"]
  rowan["Rowan Ali<br/>SWE<br/>(synthetic, no twin)"]
  casey["Casey Morgan<br/>CISO<br/>(synthetic)"]
  drew["Drew Patel<br/>Compliance Lead / DPO<br/>(synthetic)"]
  morgan --> alex
  morgan --> riley
  morgan --> jamie
  sam --> taylor
  taylor --> kai
  taylor --> rowan
  casey --> drew
```

## Who is asked at which gate

A person owns a gate for a change when their gates include it **and** either their targets include the change's target or their labels intersect the change's labels (doc 04 §3.1). Ownership is advisory in K0: the gate brief lists the owners, but any human may decide. Enforced routing is deferred (docs/DEFERRED.md §6).

| Person | Title | Gates | Targets | Labels | Twin consent |
|---|---|---|---|---|---|
| Morgan Lee | Head of Product | G1 Framing, G5 Outcome | | `money` | yes |
| Alex ze PM | PM, demo app | G1–G5 | `demo-app` | | yes |
| Riley Chen | PM, factory | G1–G5 | `factory` | | yes |
| Jamie Ortiz | Design Lead | G3 Spec freeze, G4 Acceptance | | `ui` | yes |
| Taylor Brooks | EM, product | G2 Trade-offs, G3 Spec freeze | `demo-app` | | yes |
| Sam Novak | VP Engineering / EM, platform | G2 Trade-offs, G4 Acceptance | | `perf`, `data-migration`, `integration` | yes |
| Casey Morgan | CISO | G3 Spec freeze, G4 Acceptance | | `security`, `tenancy` | yes |
| Drew Patel | Compliance Lead / DPO | G3 Spec freeze, G4 Acceptance | | `pii` | yes |
| Kai Nakamura | Senior SWE | none | | | no |
| Rowan Ali | SWE | none | | | no |

**Example.** A1 (`target: demo-app`, labels `tenancy` and `security`) at G3 Spec freeze lists Alex ze PM, Taylor Brooks, and Casey Morgan.

## Digital twins

A twin predicts what its person would decide at a gate, from that person's own past gate decisions and PM notes, and the brief shows "We think <name>'s twin would say: …". Twins advise and never decide (P28). An owner with consent but no history is shown as "twin: no history yet", with no model call. In the POC only Alex ze PM has history, so only Alex's twin produces suggestions.

Consent, data limits, and visibility are in [[policies/privacy]] (`privacy.twin.*`) and doc 12 §9.3.
