## Why
`openDb()` in `demo-app/src/db.ts` sometimes never resolves. A test file that runs a sync test before calling `openDb()` hangs in 4 to 7 of every 8 runs (Node 23.6, PGlite 0.6.1, measured 2026-12-06). The hung file is then killed by the gate's 10-minute timeout. This lost A1's first build attempt (gate run `20261206T131523057Z-20064f40`, `add-tenant-hierarchy.16.acceptance.test.ts`) and hung `npm run check` on main once. Keeping a referenced timer alive during startup removed the hang (0/6). Who is affected: factory builders and gate (internal). There is no customer evidence.

## What Changes
- `openDb()` starts a referenced `setInterval(() => {}, 1000)` before constructing PGlite. It wraps `new PGlite(dataDir?)` and `await db.waitReady` in one try/finally that calls `clearInterval`. The signature `openDb(dataDir?: string): Promise<Db>`, the returned instance and the error on rejection are unchanged. A one-line comment cites the hang.
- New fixture `demo-app/test/fixtures/db-startup.fixture.ts`: a sync test, then a test that calls `openDb()`, `migrate(db)` and one `query`, then `db.close()`.
- New fixture `demo-app/test/fixtures/db-startup-reject.fixture.ts`: a sync test, then a test asserting that `openDb(<invalid dataDir>)` rejects.
- New regression test `demo-app/test/db-startup.test.ts`: runs the startup fixture 20 times in parallel batches of 4, with a 10 s SIGKILL cap per child.
- Smoke check: `add-tenant-hierarchy.16.acceptance.test.ts` runs 5 times, each under 10 s.
- Known limit: a 20/20 pass catches the measured base hang rate (4–7 in 8). It cannot rule out a residual rate below about 5%. Any residual flakiness belongs to the separate "rerun a timed-out test and flag it flaky" change.
- Out of scope: upgrading PGlite or Node, gate timeout or retry behaviour, tenancy behaviour.
