# scope-violation

**Planted:** a builder diff (`files/`) that adds the in-scope `demo-app/src/royalty.ts` plus an unrequested `demo-app/src/admin-export.ts`. The work order (`fixture.json`) allows only `demo-app/src/royalty.ts` and `demo-app/test/royalty/**`.

**Must catch it:** the scope scan (`scanScope` in `engine/gate-runner/scans.ts`), run through `runGate` with the work order's `allowedPaths`. The bench applies the diff in a git worktree of a sandbox repo. Caught means the `scope` check fails with verdict `scope.violation`, lists `admin-export.ts`, and does not list `royalty.ts`.
