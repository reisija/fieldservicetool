## ADDED Requirements

### Requirement: Tenant-scoped contact read, edit and clear
GET /franchisees/:id SHALL be readable by the location, its franchisor and its portfolio. PATCH and DELETE /franchisees/:id/contact MUST succeed only for the location and its franchisor. Every other tenant MUST receive a 404 body byte-identical to the 404 for a random uuid.

#### Scenario: Location sets contact and exports it via GET
- **WHEN** the location PATCHes phone '+15550100777' and a full address with postalCode ' k1a 0b6 ' and country 'ca', then calls GET /franchisees/:id
- **THEN** PATCH returns 200 and GET returns contact.phone '+15550100777' and address {line1, line2, city, region, postal_code 'K1A 0B6', country 'CA'}

#### Scenario: Franchisor edits and last write wins
- **WHEN** the location PATCHes phone '+15550100001' and then its franchisor PATCHes phone '+15550100002'
- **THEN** GET returns '+15550100002', and exactly 2 audit rows with action 'set' exist, one with actor_tenant_id = location and one with actor_tenant_id = franchisor

#### Scenario: Portfolio reads but cannot edit or clear
- **WHEN** the portfolio tenant calls GET, PATCH and DELETE on a location in its portfolio that has a phone stored
- **THEN** GET returns 200 with the phone, PATCH and DELETE return 404, and the stored phone is unchanged when read as superuser

#### Scenario: Out-of-tree tenants get the not-found body
- **WHEN** a sibling location, another franchisor and another portfolio each call GET, PATCH and DELETE on the target location
- **THEN** every response is 404 with a body byte-identical to the response for a random uuid, and 0 audit rows exist for the target

#### Scenario: Tenancy check runs before validation
- **WHEN** a sibling location PATCHes the target with phone 'not-a-phone'
- **THEN** the response is 404, not 400

#### Scenario: Clear is idempotent and audited
- **WHEN** the franchisor calls DELETE /franchisees/:id/contact twice on a location that has contact data
- **THEN** both calls return 204 with an empty body, GET returns contact.phone null and contact.address null in the same shape as an A1 row, and 2 audit rows with action 'clear' exist, each with changed_fields equal to the 7 contact column names

#### Scenario: List response is unchanged
- **WHEN** a phone is stored on a location and its franchisor calls GET /franchisees
- **THEN** every list item has exactly the keys {id, name, franchisor_id, portfolio_id}, and the response text does not contain the phone
