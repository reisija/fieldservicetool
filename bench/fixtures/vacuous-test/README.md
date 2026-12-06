# vacuous-test

**Planted:** `health.acceptance.fixture.ts`, an acceptance check for scenario S1 that already passes on the base code (it checks that `src/server.ts` exists). It cannot tell a correct build from no build.

**Must catch it:** `checkMustFailFirst` (`engine/validation/contract.ts`, doc 14 §1). The bench commits a sandbox copy of demo-app to a temp git repo, places both fixture tests under `test/acceptance/A3/`, and runs them against the base commit. Caught means verdict `vacuous`, naming the S1 file and not the genuine S2 file (`royalty.acceptance.fixture.ts`, which fails on base because `src/royalty.ts` does not exist yet).

The files are named `*.fixture.ts`, not `*.test.ts`, so `node --test 'bench/**/*.test.ts'` never runs them directly.
