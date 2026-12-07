# schema-migrations Specification

## Purpose
TBD - created by archiving change add-location-contact-details. Update Purpose after archive.
## Requirements
### Requirement: Executable down migrations
migrate() SHALL apply only files matching NNNN_name.sql that do not end in .down.sql, and migrateDown(db, name) MUST execute migrations/<name>.down.sql in one transaction and delete the <name>.sql row from schema_migrations.

#### Scenario: Up, down, up on 1,000 A1 rows
- **WHEN** 0001 and 0002 are applied, 1,000 franchisees are seeded, then 0003 up, 0003 down and 0003 up run
- **THEN** the first and last migrate() return exactly ['0003_franchisee_contact.sql'], franchisees ids/names/parents are identical after every step, after down the franchisees columns, policies and app UPDATE column grants equal the 0002 state and the audit table and franchisees_franchisor_id_idx do not exist, all contact columns are null after the final up, and tenancyCheck returns no problems after each step

