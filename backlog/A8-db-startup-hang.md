---
template: intent@1
target: demo-app
profile: fast
labels: []
---
# Fix the intermittent database startup hang

## Problem
`openDb()` sometimes never resolves, so a test file hangs until the gate's 10-minute timeout kills it. A1's first build attempt was lost to this, and `npm run check` on main hung once after the A1 merge. Every change from now on runs these tests, so the hang will keep burning build attempts and budget, and the gate looks flaky to whoever reads it.

## Who is affected
franchisor, franchisee-owner, office-staff

## Evidence
- Measured locally on 2026-12-06 (Node 23.6, @electric-sql/pglite 0.6.1). A test file that runs any test, even an empty one, before calling `openDb()` hangs in 4 to 7 of every 8 runs. A file whose first test calls `openDb()` never hung (0/8). Using `PGlite.create()` instead of `new PGlite()` + `waitReady` still hangs (4/6).
- Keeping a referenced timer alive while the database starts removed the hang (0/6). This suggests the event loop has no live handle during PGlite's startup, and under the test runner the startup promise then never settles.
- `demo-app/test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts` hangs about 1 run in 3 on its own. A1 gate run `20261206T131523057Z-20064f40` timed out on this.
- No customer evidence: this is a reliability fix for the factory's own gate.

## Success metric (draft)
The startup regression check below passes 20 out of 20 runs, and `npm run check` finishes with no timeouts on 5 consecutive runs.

## Constraints
- Fix it in `demo-app/src/db.ts` `openDb()`. Keep the event loop alive until the database is ready, for example with a referenced timer cleared in `finally`, and don't change the function's signature or behaviour for callers.
- Add a regression test under `demo-app/test/` that starts a fresh child process 20 times. Each run executes a test file with a sync test followed by `openDb()`, and must finish within 10 seconds.
- Don't edit any file under `demo-app/test/acceptance/`, `demo-app/test/parity/`, or `demo-app/legacy/`. These are frozen or protected.
- `npm run check` passes.

## Out of scope
- Upgrading PGlite or Node.
- Changing the gate runner's timeout or retry behaviour. That is a separate factory change ("rerun a timed-out test and flag it flaky").
- Any change to tenancy behaviour from A1.
