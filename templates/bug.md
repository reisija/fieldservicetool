---
id: bug
version: 1
description: Bug report → fast-lane change. Repro test must fail before the fix (P16); origin change attribution feeds M7b.
appliesTo: [draft, spec]
fields:
  - { key: title, type: string, required: true }
  - { key: parent, type: string, required: true, hint: "feature / story / epic ID" }
  - { key: observed, type: markdown, required: true }
  - { key: expected, type: markdown, required: true, hint: "cite spec scenario ID if one exists" }
  - { key: repro, type: markdown, required: true }
  - { key: environment, type: string, required: true, hint: "local | staging | prod (Tier B)" }
  - { key: severity, type: enum, options: [S1, S2, S3, S4], required: true }
  - { key: labels, type: enum, multi: true, options: [money, tenancy, mobile, data-migration] }
  - { key: originChange, type: string, required: false, hint: "change ID or 'unknown'" }
requiredSections: [Observed, Expected, Repro, Impact, Spec gap?]
---
# {{id}}: {{title}} ({{severity}})

## Observed
{{observed}}

## Expected
{{expected}}

## Repro
{{repro}}
Environment: {{environment}}

## Impact
<tenants / locations / money affected>

## Spec gap?
<is there a missing scenario? if yes, the fix adds it and retro proposes a spec delta>

Origin change: {{originChange}} · Parent: {{parent}}
