## Fix (WO-1, `demo-app/src/db.ts` only)
```ts
// Keep a referenced handle while PGlite starts: without one, startup under node --test hung 4-7/8 runs (A8).
export async function openDb(dataDir?: string): Promise<Db> {
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const db = dataDir ? new PGlite(dataDir) : new PGlite();
    await db.waitReady;
    return db;
  } finally {
    clearInterval(keepAlive);
  }
}
```
The timer starts before the constructor runs, so a synchronous throw also clears it. The interval is never `unref()`'d. `migrate()` and `withTenant()` are unchanged.

## Fixtures and regression test (WO-2)
- `test/fixtures/db-startup.fixture.ts`: `test('sync', () => {})`, then a test that runs `openDb()` (in-memory), `migrate(db)`, `db.query('select 1')`, and `db.close()`. Imports use `../../src/db.ts`.
- `test/fixtures/db-startup-reject.fixture.ts`: a sync test, then a test that writes a regular file under `os.tmpdir()` and asserts `await assert.rejects(openDb(join(file, 'sub')))`. It must not catch and re-wrap the error.
- The `.fixture.ts` suffix keeps both files out of the main `*.test.ts` glob.
- `test/db-startup.test.ts`: spawns `process.execPath --test <fixture>` with cwd `demo-app/`, 20 runs in batches of 4. Each child is killed with SIGKILL at 10 000 ms. The test asserts `signal === null`, `status === 0` and `ms < 10000`, and names the run index on failure. The parent never waits without a timer.

## Acceptance tests
Both acceptance tests live in `demo-app/test/acceptance/`, with ROOT = `import.meta.dirname/../..` = `demo-app/`. The A1 5x smoke is folded into scenario 1 rather than kept as its own test. On its own it passes on base, so it cannot be a standalone contract check.

## Evidence the builder must record (process, not automated)
- Red run: the regression test against the unpatched `db.ts`, same parallel mode, with at least 1 of 20 runs killed. Record the output.
- Green run: 20/20 with the fix.
- 5 gate run IDs where `npm run check` exits 0 with no timeout.
- Run every test with `--test-timeout=20000` and one file at a time until the fix lands (PM note).

## Rollback
Revert `openDb()`. There is no data or schema impact.
