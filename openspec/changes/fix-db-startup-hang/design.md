## Fix (`demo-app/src/db.ts`)
```ts
// Referenced timer: without a live handle, PGlite startup under node --test can never settle (A8).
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
- The timer starts before the constructor. A synchronous throw is inside the try, so the timer is cleared on that path too.
- The timer is never `unref()`'d.
- `migrate()` and `withTenant()` are unchanged.

## Regression test (`demo-app/test/db-startup.test.ts`)
- `runChild(args)` wraps `child_process.spawn(process.execPath, args, { cwd: demo-app root })`.
  - A `setTimeout` sends SIGKILL to the child after 10 000 ms.
  - It resolves to `{ index, status, signal, ms, output }`.
- `runBatched(n, args, 4)` launches the runs in groups of 4 and awaits each group with `Promise.all`.
- The parent never waits without a bound.

## Fixtures (`demo-app/test/fixtures/`)
- The `.fixture.ts` suffix keeps the files out of the `npm test` glob `test/*.test.ts`.
- The success fixture runs a sync test, then `openDb()`, `migrate(db)` and `query`, then `db.close()`. It uses the in-memory database, so runs share no state.
- The reject fixture uses a path under a regular file, so the path cannot be a directory.

## Cost
- A passing run is about 25 children in 7 batches. Wall-clock time is about 7× one cold start.
- The worst case is about 70 s, or about 80 s including the reject run.

## Red-run evidence (P15)
- The builder runs the new test against the base `openDb()` and records the output, which must show at least 1 run over 10 s.
- The red run uses the same batch mode as the green run.

## Rollback
Revert `openDb()`. There is no data to roll back.
