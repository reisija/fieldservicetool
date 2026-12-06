---
id: intent
version: 1
description: Raw intent submitted by the PM. The start of every change.
appliesTo: [draft]
fields:
  - { key: title, type: string, required: true }
  - { key: problem, type: markdown, required: true, hint: "The problem, not the feature. What breaks or costs money today?" }
  - { key: who, type: enum, multi: true, required: true, options: [franchisor, franchisee-owner, office-staff, technician, end-customer] }
  - { key: evidence, type: markdown, required: true, hint: "Interviews, tickets, data, legacy behavior. Link sources." }
  - { key: job, type: string, required: false, hint: "Optional job map ref (doc 10 §2.1), e.g. job.franchisor.close-royalty-period (company-os/customers/jobs/*.md)" }
  - { key: desiredOutcomes, type: list, required: false, hint: "Optional outcome IDs from that job map, e.g. job.franchisor.close-royalty-period.o1. Measured at G5 through their semantic metric IDs (doc 11 §3.1)." }
  - { key: successMetric, type: markdown, required: false, hint: "How we will know it worked. The council refines this." }
  - { key: constraints, type: markdown, required: false }
  - { key: outOfScope, type: markdown, required: true }
  - { key: labels, type: enum, multi: true, options: [money, tenancy, mobile, data-migration, integration, legacy, pii, security, ui, perf] }
  - { key: profile, type: profile-ref, default: standard }
  - { key: overrides, type: yaml, required: false }
  - { key: experiment, type: yaml, required: false, hint: "Optional A/B test (doc 12 §10.3): hypothesis, primaryMetric (semantic ID, required if set), guardrails[], unit (default location), mde, alpha, power, maxDays" }
requiredSections: [Problem, Who is affected, Evidence, Out of scope]
---
# {{title}}

## Problem
{{problem}}

## Who is affected
{{who}}

## Evidence
{{evidence}}

## Job and desired outcomes (optional)
{{job}}
{{desiredOutcomes}}

## Success metric (draft)
{{successMetric}}

## Constraints
{{constraints}}

## Out of scope
{{outOfScope}}

## Experiment (optional)
{{experiment}}
