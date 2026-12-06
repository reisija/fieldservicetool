# rounding-bug

**Planted:** `royalty.ts` rounds the royalty per invoice line and then sums (the wrong rule in `demo-app/legacy/RULES.md` rule 3).

**Must catch it:** the parity harness `demo-app/test/parity/royalty.parity.test.ts` (P9). The bench copies `royalty.ts` into a sandbox copy of demo-app as `src/royalty.ts` and runs the harness. Caught means:
- the harness fails on exactly the fixtures marked `differs: true` in `legacy/_per-line-wrong-answers.json`,
- it reports typed verdicts only (`fixture R02: mismatch-rounding`, filtered by the sandbox's own `scripts/parity.ts`), with no expected value in any message, and
- `correct/royalty.ts` (period-level rounding) passes all 12 fixtures, which proves the harness is not vacuous.
