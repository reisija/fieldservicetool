## Why
`openDb()` in `demo-app/src/db.ts` sometimes never resolves. When that happens the test file hangs until the gate's 10-minute timeout kills it. On 2026-12-06 (Node 23.6, PGlite 0.6.1) a test file that ran a sync test before `openDb()` hung in 4 to 7 of every 8 runs. `add-tenant-hierarchy.16.acceptance.test.ts` hung about 1 run in 3, and that hang cost A1 gate run `20261206T131523057Z-20064f40`. Keeping a referenced timer alive during startup removed the hang (0/6 runs). Every future change runs these tests, so the hang keeps costing build attempts and budget and makes the gate look flaky.

Who is affected: factory builders and gate (internal). There is no customer evidence.

## What Changes
- `openDb()` starts a referenced `setInterval(() => {}, 1000)` before it constructs PGlite. It wraps `new PGlite(dataDir?)` and `await db.waitReady` in one try/finally that calls `clearInterval`. A one-line comment cites the hang.
- The signature stays `openDb(dataDir?: string): Promise<Db>` and the function returns the same PGlite instance. On failure it rejects with the original error.
- New regression test `demo-app/test/db-startup.test.ts`:
  - It runs 20 fresh child processes in parallel batches of 4, each killed with SIGKILL after 10 s.
  - Each child runs `node --test` on a fixture that does a sync test, then `openDb()`, `migrate(db)` and one `query`.
  - It runs a rejection-path fixture.
  - It runs `test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts` 5 times as a smoke test. The test only executes that file and does not edit it.
- New fixtures under `demo-app/test/fixtures/*.fixture.ts`. The `npm test` glob `test/*.test.ts` does not match them.
- Evidence to record:
  - A red run of the regression test against the unpatched `db.ts`, with at least 1 of 20 runs over 10 s.
  - A 20/20 green run with the fix.
  - 5 gate run IDs where `npm run check` exits 0 with no timeout.
- Known limit: 20/20 catches the measured base hang rate (4–7 in 8) but cannot rule out a residual rate below about 5%. Any remaining flakiness belongs to the separate change "rerun a timed-out test and flag it flaky".
