## ADDED Requirements

### Requirement: openDb keeps the event loop alive until the database is ready
`openDb(dataDir?: string)` MUST hold a referenced timer from before PGlite construction until `waitReady` settles, MUST clear it in all cases, and SHALL resolve to the ready PGlite instance or reject with the original error unchanged.

#### Scenario: Sync test before openDb, migrate and query does not hang
- **WHEN** a fresh child process runs `node --test test/fixtures/db-startup.fixture.ts`, where a synchronous test runs before a test that calls `openDb()` (in-memory), `migrate(db)` and `db.query('select 1 as one')`, 20 times in parallel batches of 4
- **THEN** every child exits with status 0 and signal null within 10 000 ms, and on failure the test names the failing run index

#### Scenario: Child exits on its own after the fixture finishes
- **WHEN** the fixture's tests finish and it has called `db.close()`
- **THEN** the child process exits within 10 000 ms without being killed, which shows no keep-alive interval is still running

#### Scenario: Failed startup rejects and does not keep the process alive
- **WHEN** a child runs `node --test test/fixtures/db-startup-reject.fixture.ts`, which calls `openDb()` with a dataDir under a regular file
- **THEN** `openDb()` rejects with the error thrown by PGlite, the fixture's `assert.rejects` passes, and the child exits with status 0 and signal null within 10 000 ms

#### Scenario: A1 acceptance file no longer hangs
- **WHEN** `node --test test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts` runs 5 times in fresh child processes, in parallel batches of 4
- **THEN** every run exits with status 0 and signal null within 10 000 ms
