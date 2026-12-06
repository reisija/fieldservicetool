## ADDED Requirements

### Requirement: Additive reversible contact migration
Migration 0003 SHALL add only nullable contact columns with no default to franchisees, and the file 0003_franchisee_contact.down.sql MUST restore the 0002 column and policy shape when applied.

#### Scenario: Existing A1 rows read back with null contact fields
- **WHEN** a franchisee row created with only A1 columns is read after all migrations have run
- **THEN** phone, address_line1, address_line2, address_city, address_region, address_postal_code, address_country and contact_updated_at are all null

#### Scenario: Up then down then up keeps A1 data
- **WHEN** 1,000 A1 franchisees are seeded, the down file is applied, and migrate() is run again
- **THEN** after the down the franchisees columns are exactly {id, franchisor_id, portfolio_id, name, created_at}, franchisees_update and franchisee_contact_audit do not exist, the row count and the A1 values are unchanged after every step, and migrate() never records a *.down.sql file in schema_migrations

### Requirement: Contact columns are the only updatable columns
The app role MUST be able to UPDATE only the 7 contact columns and contact_updated_at on franchisees, and the database SHALL reject invalid phone values and partial addresses with SQLSTATE 23514.

#### Scenario: Immutable A1 columns stay immutable
- **WHEN** the app role, under withTenant as the location, updates name or franchisor_id
- **THEN** the statement fails with SQLSTATE 42501

#### Scenario: DB CHECK rejects bad phone and partial address
- **WHEN** the app role, under withTenant and bypassing validate.ts, sets phone to '12345' or sets only address_city
- **THEN** each statement fails with SQLSTATE 23514

#### Scenario: Audit table is tenant-isolated and append-only
- **WHEN** franchisee_contact_audit is inspected and the app role tries to delete from it
- **THEN** RLS is enabled and forced with at least one policy, and the delete fails with SQLSTATE 42501
