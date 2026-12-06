// Reference implementation (period-level rounding). Used only by the benchmark to prove the parity
// harness is not vacuous: this must pass every legacy fixture.
export interface RoyaltyInput {
  plan: { rateBps: number; minimumCents?: number; capCents?: number };
  invoices: { id: string; amountCents: number; refundCents?: number; creditCents?: number }[];
}

/** round-half-up(n / d) for integers, d > 0, n >= 0. */
const divRoundHalfUp = (n: number, d: number) => Math.floor((2 * n + d) / (2 * d));

export function computeRoyalty(input: RoyaltyInput): { netCents: number; royaltyCents: number } {
  const netCents = input.invoices.reduce((s, i) => s + i.amountCents - (i.refundCents ?? 0) - (i.creditCents ?? 0), 0);
  if (netCents <= 0) return { netCents, royaltyCents: 0 };
  let royaltyCents = divRoundHalfUp(netCents * input.plan.rateBps, 10_000);
  if (input.plan.capCents !== undefined) royaltyCents = Math.min(royaltyCents, input.plan.capCents);
  if (input.plan.minimumCents !== undefined) royaltyCents = Math.max(royaltyCents, input.plan.minimumCents);
  return { netCents, royaltyCents };
}
