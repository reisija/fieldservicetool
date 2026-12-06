# Legacy royalty rules

Money is integer cents. All arithmetic is exact integer arithmetic; never use floating point for money.

`ratePct` is a percentage with at most two decimals. Convert it to integer basis points first: `rateBps = ratePct × 100` (6 → 600, 6.5 → 650, 7.25 → 725), parsed from the decimal string, not by float multiplication.

`roundHalfUp(n / d)` for integers `n ≥ 0`, `d > 0` is `floor((2n + d) / (2d))`: the nearest integer, and an exact half (x.5) goes up.

1. **Net base** for a period: `netCents = Σ over invoices of (amountCents − refundCents − creditCents)`, where a missing `refundCents` or `creditCents` is 0. Refunds recorded in the period reduce the base even if the invoice was issued in an earlier period (fixture R07).
2. **Zero or negative net base gives royalty 0.** If `netCents ≤ 0`, `royaltyCents = 0`. No negative royalty, and neither the cap nor the minimum applies (R09, R10).
3. **Round once, on the period total.** Otherwise `royaltyCents = roundHalfUp(netCents × rateBps / 10000)`. It is NOT rounded per invoice line. Per-line rounding (round each line, then sum) gives a different answer on R02, R04, R05, R12.
4. **Cap.** If the plan has `cap` (cents), `royaltyCents = min(royaltyCents, cap)`, applied after rounding.
5. **Monthly minimum.** If the plan has `minimumCents` (and `netCents > 0`), `royaltyCents = max(royaltyCents, minimumCents)`, applied after the cap.
6. `grossCents = Σ amountCents`. `lines` = one entry per invoice, in input order: `{ invoiceId, netCents }` with that invoice's unrounded net cents (informational).
