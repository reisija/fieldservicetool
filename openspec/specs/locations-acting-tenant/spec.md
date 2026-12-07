# locations-acting-tenant Specification

## Purpose
TBD - created by archiving change add-locations-page. Update Purpose after archive.
## Requirements
### Requirement: Demo-only pasted acting tenant
The page SHALL take the acting tenant from a labelled `Acting as tenant id` input next to the text `Demo only, not authentication`, MUST accept only an anchored case-insensitive uuid, and no route SHALL list tenants.

#### Scenario: Acting-tenant input is labelled and marked demo only
- **WHEN** `GET /locations` is fetched
- **THEN** the HTML contains `<label for="acting-tenant">Acting as tenant id</label>`, an input with `id="acting-tenant"`, and `Demo only, not authentication`

#### Scenario: No demo tenant listing exists in any mode
- **WHEN** `GET /demo/tenants` is sent with `DEMO_MODE` unset, `0` and `1`, and `demo-app/src` is scanned
- **THEN** each response is 404 with body exactly `{"error":"not_found"}` and no file under `demo-app/src` contains `DEMO_MODE`

#### Scenario: Tenant id check matches checkTenant
- **WHEN** `isTenantId` is called with a lowercase uuid, an uppercase uuid, an empty string, a uuid with surrounding text and two joined uuids
- **THEN** it returns true for the two uuids only

