# db-startup Specification

## Purpose
TBD - created by archiving change fix-db-startup-hang. Update Purpose after archive.
## Requirements
### Requirement: Database startup completes under the test runner
`openDb()` SHALL keep a referenced timer alive from before PGlite construction until `waitReady` settles, clear it in `finally`, and return the same PGlite instance with signature `openDb(dataDir?: string): Promise<Db>` unchanged.

#### Scenario: Sync test before openDb, migrate and query does not hang
- **WHEN** `demo-app/test/fixtures/db-startup.fixture.ts` (a sync test, then `openDb()`, `migrate(db)`, one `query`, `db.close()`) is run with `node --test` in 20 fresh child processes, 4 at a time, and `test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts` is run in 5 fresh child processes, 4 at a time
- **THEN** all 25 children exit on their own with status 0, no signal, and each in under 10 000 ms

#### Scenario: Failed startup rejects and the process exits
- **WHEN** `demo-app/test/fixtures/db-startup-reject.fixture.ts` runs a sync test and then calls `openDb()` with a dataDir nested under a regular file, in a fresh child process under `node --test`
- **THEN** `openDb()` rejects with the PGlite error unchanged, the fixture's test passes, and the child exits with status 0 and no signal in under 10 000 ms

