## ADDED Requirements

### Requirement: No contact values in errors, logs, audit or events
Validation errors SHALL be returned as {errors:[{field, code}]} without echoing input. Audit rows and events MUST contain field names and booleans only, never contact values.

#### Scenario: Invalid phone error does not echo input
- **WHEN** the location PATCHes phone '+1555BADNUM' with street 'ZZTEST STREET'
- **THEN** the response is 400 with body {errors:[{field:'phone', code:'e164'}]}, and neither string appears in the response body or in captured stdout/stderr

#### Scenario: Partial address names each missing field
- **WHEN** the location PATCHes an address object with line1, city, region and country but no postalCode
- **THEN** the response is 400 and errors contains {field:'address.postalCode', code:'required_with_address'}

#### Scenario: Audit rows hold no values
- **WHEN** the location PATCHes phone '+15550100777' and street 'ZZTEST STREET'
- **THEN** the single new audit row has action 'set' and changed_fields listing the changed column names, and its JSON text contains neither value

#### Scenario: Events are emitted after commit without values
- **WHEN** a 400 PATCH, an out-of-tree PATCH, an in-tree PATCH and an in-tree DELETE are made by a franchisor
- **THEN** exactly 2 events are captured, franchisee.contact_updated and franchisee.contact_cleared, each with exactly the agreed keys, actor_role 'franchisor', schema_version 1, and no seeded contact value in the payload

#### Scenario: Successful PATCH logs no contact values
- **WHEN** the location successfully PATCHes phone '+15550100777' and street 'ZZTEST STREET'
- **THEN** captured stdout and stderr contain neither string
