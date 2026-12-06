---
id: runbook
version: 1
description: Mitigation runbook in company-os/runbooks/. Automatable steps use allowlisted commands; auto steps must be pre-approved via their own change (P21).
appliesTo: [incident]
fields:
  - { key: id, type: string, required: true, hint: "RB-<area>-<name>" }
  - { key: target, type: enum, options: [demo-app, factory], required: true }
  - { key: trigger, type: markdown, required: true }
  - { key: steps, type: list, required: true, hint: "each: n, kind (manual|automatable), command?, auto (bool), expected, rollback" }
  - { key: owner, type: string, required: true }
  - { key: reviewBy, type: date, required: true }
requiredSections: [When to use, Steps, Verify, Roll back the mitigation]
---
# {{id}}: {{title}}

## When to use
{{trigger}}

## Steps
| # | Kind | Command (allowlisted) | Auto? | Expected outcome |
|---|---|---|---|---|

## Verify
<how to confirm impact stopped, e.g. SLO back in budget, synthetic probe green>

## Roll back the mitigation
<how to undo this runbook if it made things worse>

Owner: {{owner}} · Review by: {{reviewBy}}
