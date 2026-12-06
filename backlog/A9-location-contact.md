---
template: intent@1
target: demo-app
profile: standard
labels: [pii, data-migration, tenancy]
overrides: {"budget": {"maxUsd": 15}, "council": {"seats": ["pm", "architect", "skeptic", "ux", "analytics", "nfr", "privacy"]}}
---
# Location contact details

## Problem
A franchisee (a location) has only a name. Nobody in the network can see how to reach a location: no phone and no address. The franchisor can't contact its own locations from the system, and later features have nowhere to read a location's contact details from: lead routing by postal code (A5), quotes and follow-ups (A7). When this data is added, it must stay inside the tenant tree. Another franchisor, or a sibling location, must never see it. For an owner-operated location, a phone number or address can be a person's personal data.

## Who is affected
franchisor, franchisee-owner, office-staff

## Evidence
- No customer evidence. This is a demo scaffold change, and the personas in `company-os/customers/personas/` are hypotheses.
- Current schema (`demo-app/migrations/0002_tenancy.sql`, A1): `franchisees` has `id, franchisor_id, portfolio_id, name, created_at`, with RLS forced and UPDATE revoked. `GET/POST /franchisees` exist (A1).
- The public site lists a REST API for leads, contacts, jobs, invoices and payments (`company-os/PRODUCT.md`), so location contact data is part of the domain.
- `company-os/policies/privacy.md` requires a data inventory, a class tag on every column, purpose and lawful basis, retention, a deletion and export path, and no PII in logs.

## Success metric (draft)
A location's phone and address can be stored and read only inside its tenant tree: the location itself, its franchisor, and its portfolio. Leak tests show that no other tenant can read them. The migration applies and rolls back cleanly on a database that already holds A1 data.

## Constraints
- Add optional contact fields to franchisees: phone, plus a postal address with at least street, city, region and postal code. The council decides the exact shape and validation, for example E.164 for phone.
- Reuse A1's tenancy: the same RLS model, `withTenant`, and the 404-not-403 behaviour for rows outside the tenant. No new endpoint may bypass `ctx.db`.
- Privacy rules from `company-os/policies/privacy.md`:
  - **Data inventory and tagging:** a data inventory in design.md, and a `-- class:` tag on every new column.
  - **Purpose and lawful basis:** stated for each field.
  - **Retention:** a retention period for each field.
  - **Deletion:** a way to clear a location's contact data.
  - **Logs:** no phone numbers or addresses in logs or errors.
- Migration safety: a forward migration plus a written rollback. Existing A1 rows stay valid, with the new fields null. State the backup and restore impact against `company-os/nfr-baseline.md`.
- The council and G2 decide who may edit contact details (the location, its franchisor, or both). UPDATE is currently revoked on `franchisees`, so editing needs an explicit, audited path.
- `npm run check` passes, including the tenancy check.

## Out of scope
- UI pages. The franchisee directory page is a separate feature.
- End-customer contacts (`e.contact`). That is a different entity.
- Geocoding, address autocomplete, or territory routing (A5).
- Export to external systems and data-subject request tooling beyond "clear contact data".
