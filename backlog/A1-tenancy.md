---
template: intent@1
target: demo-app
profile: thorough
labels: [tenancy]
overrides: {"budget": {"maxUsd": 10}}
---
# Tenant hierarchy and isolation

## Problem
Every later feature stores data per franchisee, but the app has no tenant model yet. Without one, a franchisee could read another location's data, or a franchisor could read a competitor brand's data. In a multi-brand portfolio that is a contract and trust failure, so isolation has to exist before any business data does.

## Who is affected
franchisor, franchisee-owner, office-staff

## Evidence
- docs/08-demo-app-and-backlog.md §3 item 1: three-tier ownership, and tenancy is non-negotiable.
- company-os/constitution.md: every table has RLS enabled and forced, and tenant queries run as the `app` role.
- demo-app seed: `withTenant` and the tenancy gate check already exist, but no tenant tables do.

## Success metric (draft)
Zero cross-tenant reads or writes across a leak suite that covers every endpoint, for each of the three tiers.

## Constraints
- Portfolio → franchisor → franchisee, with roles that flow down: a franchisor-level user sees all of that brand's franchisees, and a franchisee-level user sees only its own location.
- RLS on every table. The tenancy check in `npm run check` must pass.
- REST endpoints to create and list franchisors and franchisees, scoped by the caller's tenant context (header `x-tenant-id` stands in for auth).

## Out of scope
Authentication and login, user management UI, billing, and any business entities such as jobs or invoices.
