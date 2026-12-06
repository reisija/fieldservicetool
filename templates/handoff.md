---
id: handoff
version: 1
description: Structured handoff at the end of every builder/validator run. Evidence to inspect, not proof; the engine re-verifies.
appliesTo: [build, review]
fields:
  - { key: workOrders, type: list, hint: "each: id, status (done|partial|not-started)" }
  - { key: commands, type: list, hint: "each: command, exitCode" }
  - { key: discovered, type: list, hint: "issues found, incl. outside scope" }
  - { key: assumptions, type: list, hint: "anything the spec did not say; each counts as a spec defect" }
  - { key: procedure, type: enum, options: [followed, deviated] }
  - { key: deviations, type: list }
  - { key: uncheckable, type: list, hint: "each: check, reason, what is needed to run it safely" }
  - { key: abstain, type: object, required: false, hint: "{reason, question} → goes to PM" }
requiredSections: [Work orders, Commands, Discovered, Assumptions, Procedure, Checks not run]
---
# Handoff: {{seat}} · {{changeId}} · attempt {{attempt}}

## Work orders
| WO | Status | Notes |
|---|---|---|

## Commands
| Command | Exit code |
|---|---|

## Discovered
- <issue> (in scope? y/n)

## Assumptions
- <assumption the spec didn't settle>

## Procedure
{{procedure}}. Deviations: <list or none>

## Checks not run
| Check | Reason | Needed to run safely |
|---|---|---|
