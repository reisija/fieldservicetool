---
id: review-finding
version: 1
description: One reviewer's findings on a build
appliesTo: [review]
fields:
  - { key: reviewer, type: enum, options: [code, qa, security, privacy, tenancy, money, ux, accessibility, architecture, performance, skeptic] }
  - { key: findings, type: list, hint: "each: severity (blocking|non-blocking), file, line, summary, scenarioId, suggestedFix" }
  - { key: verdict, type: enum, options: [pass, fail] }
requiredSections: [Verdict, Findings]
---
# Review: {{reviewer}}

## Verdict
{{verdict}}

## Findings
| Severity | File:line | Summary | Scenario | Suggested fix |
|---|---|---|---|---|
