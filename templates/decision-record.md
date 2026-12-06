---
id: decision-record
version: 1
description: Written at done into company-os/decisions/. Product and architecture decisions in one record.
appliesTo: [done]
fields:
  - { key: number, type: number }
  - { key: status, type: enum, options: [accepted, superseded] }
  - { key: owner, type: string }
  - { key: reviewBy, type: date }
requiredSections: [Context, Decision, Alternatives considered, Consequences, Links]
---
---
type: decision
number: {{number}}
status: {{status}}
owner: {{owner}}
review-by: {{reviewBy}}
applies-to: [<areas>]
change: <change id>
---
# {{number}}. {{title}}

## Context
<problem and evidence, 3-5 sentences>

## Decision
<what we decided, including G2 choices>

## Alternatives considered
| Option | Why rejected | Held by |
|---|---|---|

## Consequences
<what becomes easier or harder, what to watch, success metric and when we check it>

## Links
intent · council log · spec · acceptance · [[related decisions]]
