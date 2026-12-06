---
id: triage
version: 1
description: Triage seat output, shown at G1
appliesTo: [intake]
fields:
  - { key: type, type: enum, options: [feature, bug, refactor, spike, chore] }
  - { key: complexity, type: enum, options: [low, medium, high, critical] }
  - { key: risk, type: enum, options: [low, medium, high] }
  - { key: labels, type: enum, multi: true }
  - { key: suggestedProfile, type: profile-ref }
  - { key: intentQuality, type: number, hint: "0-100; below 60 recommends revise" }
  - { key: missing, type: list }
requiredSections: [Restated problem, Classification, Gaps in the intent, Suggested profile and why, Cost forecast]
---
# Triage: {{title}}

## Restated problem
<one paragraph, in the customer's terms>

## Classification
type · complexity · risk · labels

## Gaps in the intent
- <missing evidence, unclear actor, hidden dependency>

## Suggested profile and why
<profile> because <reason>

## Cost forecast
expected $<x>, max $<y> (filled by engine)
