---
id: plan
version: 1
description: Optional planning phase output. Slices an intent into ordered child changes.
appliesTo: [planning]
fields:
  - { key: slices, type: list, hint: "each: title, goal, dependsOn, risk, suggestedProfile" }
  - { key: prototype, type: markdown, required: false }
requiredSections: [Pattern behind the request, Slices, Order and dependencies, Unknowns to resolve first, Prototype]
---
# Plan: {{title}}

## Pattern behind the request
<is this one instance of a bigger problem? root cause vs narrow patch>

## Slices
| # | Slice | Goal | Depends on | Risk | Profile |
|---|---|---|---|---|---|

## Order and dependencies
<why this order>

## Unknowns to resolve first
- <spike or question; the first slice should retire it>

## Prototype
<optional: throwaway prototype description or link, what to test with customers>
