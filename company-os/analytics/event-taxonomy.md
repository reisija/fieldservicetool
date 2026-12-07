---
type: analytics
owner: Alex ze PM
source:
  - docs/17-semantic-and-context-layer.md §3 (S1)
  - docs/13-metrics.md
  - https://getserviceminder.com/platform/reporting
reviewBy: 2027-03-01
status: draft
confidence: inferred
---
# Event taxonomy (demo app)

One naming convention for product events in the demo app. Factory events (telemetry) live in doc 13 §4 and are not covered here.

## Naming
- `object.action_past_tense`, lower snake case: `invoice.issued`, `lead.routed`.
- Object names are entity IDs from `semantic/entities.yaml` without the `e.` prefix.
- Every property that is a business quantity references a semantic ID (S1), e.g. `total_cents → e.invoice.total_cents`.

## Required properties on every event
| Property | Type | Notes |
|---|---|---|
| `event_id` | uuid | Idempotency |
| `occurred_at` | ISO-8601 UTC | |
| `franchisor_id` | id | Tenant scope |
| `franchisee_id` | id or null | Null for brand-level events |
| `actor_role` | enum | `portfolio`, `franchisor`, `franchisee_owner`, `office_staff`, `technician`, `system` |
| `schema_version` | int | Bump on property change |

## Seed events
| Event | Key properties | Feeds |
|---|---|---|
| `lead.created` | `postal_code`, `source` | `m.lead_conversion` |
| `lead.routed` | `territory_id`, `routing_ms` | `m.lead_unrouted_rate` |
| `lead.unrouted` | `postal_code`, `reason` | `m.lead_unrouted_rate` |
| `job.created` / `job.completed` | `job_id`, `lead_id?` | `m.jobs_completed`, `m.lead_conversion` |
| `invoice.issued` / `invoice.voided` | `invoice_id`, `total_cents` | `m.invoiced_revenue` |
| `payment.recorded` | `invoice_id`, `amount_cents`, `kind` | |
| `refund.recorded` | `invoice_id`, `amount_cents` | `m.royalty_base` |
| `royalty_period.closed` | `period_id`, `royalty_due_cents` | `m.royalty_due` |
| `royalty_adjustment.approved` | `period_id`, `amount_cents` | `m.royalty_due` |
| `brand_template.pushed` | `template_id`, `version`, `overridden_count` | |
| `franchisee.contact_updated` | `fields_changed`, `has_phone`, `has_full_address` (no contact values; postal_code excluded on e.franchisee) | |
| `franchisee.contact_cleared` | `fields_cleared`, `has_phone`, `has_full_address` (no contact values; postal_code excluded on e.franchisee) | |

## Invoicing events emitted (A2, `demo-app/src/invoicing/repo.ts`)
Emitted after commit at `schema_version` 1 with `actor_role` `franchisee_owner`. Replays and rejected writes emit nothing.

| Event | Properties beyond the required set |
|---|---|
| `job.completed` | `job_id` (first completion only) |
| `invoice.issued` | `invoice_id`, `job_id`, `total_cents`, `line_count` |
| `invoice.voided` | `invoice_id`, `from_status` |
| `payment.recorded` | `payment_id`, `invoice_id`, `amount_cents`, `invoice_status_after` (no `kind` until deposits, M5) |
| `refund.recorded` | `refund_id`, `payment_id`, `invoice_id`, `amount_cents` |

No personal data in event properties: never names, emails, phone numbers, or street addresses. Postal code is allowed.
