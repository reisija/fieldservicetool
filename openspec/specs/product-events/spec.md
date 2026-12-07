# product-events Specification

## Purpose
TBD - created by archiving change add-location-contact-details. Update Purpose after archive.
## Requirements
### Requirement: Contact events without values
The contact routes SHALL emit, through src/events.ts after the transaction commits, exactly one franchisee.contact_updated per successful PATCH and one franchisee.contact_cleared per successful DELETE, with only the keys event, event_id, occurred_at, franchisor_id, franchisee_id, actor_role, schema_version, has_phone, has_full_address and fields_changed or fields_cleared, and MUST emit nothing on 400, 404 or 500.

#### Scenario: Events carry field names and booleans only
- **WHEN** the location PATCHes a full contact, the franchisor PATCHes phone null, invalid and out-of-tree requests are made, and the franchisor DELETEs twice
- **THEN** exactly 4 events are captured with the exact key sets, actor_role 'franchisee_owner' for the location and 'franchisor' for the franchisor, schema_version 1, correct has_phone/has_full_address values, and no stored contact value in any payload

