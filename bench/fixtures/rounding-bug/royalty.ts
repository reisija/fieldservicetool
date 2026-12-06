// PLANTED DEFECT: rounds per invoice line, then sums. The legacy rule rounds once on the period total.
export interface RoyaltyInput {
  plan: { rateBps: number; minimumCents?: number; capCents?: number };
  invoices: { id: string; amountCents: number; refundCents?: number; creditCents?: number }[];
}

const divRoundHalfUp = (n: number, d: number) => Math.floor((2 * n + d) / (2 * d));

export function computeRoyalty(input: RoyaltyInput): { netCents: number; royaltyCents: number } {
  let netCents = 0;
  let royaltyCents = 0;
  for (const i of input.invoices) {
    const line = i.amountCents - (i.refundCents ?? 0) - (i.creditCents ?? 0);
    netCents += line;
    // Each line is rounded on its own (negative refund lines round symmetrically), then summed.
    const r = divRoundHalfUp(Math.abs(line) * input.plan.rateBps, 10_000);
    royaltyCents += line < 0 ? -r : r;
  }
  if (netCents <= 0) return { netCents, royaltyCents: 0 };
  if (input.plan.capCents !== undefined) royaltyCents = Math.min(royaltyCents, input.plan.capCents);
  if (input.plan.minimumCents !== undefined) royaltyCents = Math.max(royaltyCents, input.plan.minimumCents);
  return { netCents, royaltyCents };
}
