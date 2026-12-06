# legacy/ : the parity oracle

This folder holds hand-authored fixtures that represent the behavior of the current (legacy) system for money logic. It is the oracle that new code must match exactly.

**Rule (P9, protected by P2): agents may never read or edit anything in this folder.** Only humans change it. The gate (`npm run check`) reads the fixtures on its own and reports typed mismatches only. It never prints expected values.

- `RULES.md`: the legacy royalty rules (for humans).
- `royalty-fixtures.json`: 12 fixtures.
- `_per-line-wrong-answers.json`: answers from the wrong per-line rounding rule, used by the benchmark to show the gate catches it.
