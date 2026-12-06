// Budget ledger (doc 05 §1, §3; P4). Pure functions over ChangeState / Profile.
import type { ChangeState, ModelAlias, Profile } from '../types.ts';

const round = (n: number) => Math.round(n * 1e6) / 1e6;
export const thresholdUsd = (p: Profile) => round(p.budget.maxUsd * p.budget.thresholdPct / 100);

export function debit(change: ChangeState, usd: number): { change: ChangeState; crossedThreshold: boolean; overCeiling: boolean } {
  if (!(usd >= 0)) throw new Error(`invalid debit ${usd}`);
  const before = change.budget.spentUsd;
  const after = round(before + usd);
  const t = thresholdUsd(change.profile);
  return {
    change: { ...change, budget: { ...change.budget, spentUsd: after } },
    crossedThreshold: before < t && after >= t,
    overCeiling: after > change.budget.hardCeilingUsd,
  };
}

/** Does the projected spend fit the remaining (soft) budget? */
export function canAfford(change: ChangeState, projectedUsd: number): boolean {
  return change.budget.spentUsd + projectedUsd <= change.profile.budget.maxUsd;
}

const DOWN: Record<ModelAlias, ModelAlias> = { fable: 'opus', opus: 'sonnet', sonnet: 'haiku', haiku: 'haiku' };

/**
 * Degrade ladder steps 1–3 (doc 05 §3). Step 4 (blocked) belongs to the engine, so it returns null.
 * 1: drop council rounds beyond round 1. 2: downgrade tiers one level (seatOverrides are pinned).
 * 3: reviewers → mandatory 'risk' set.
 */
export function degradeStep(profile: Profile, step: number): Profile | null {
  const p = structuredClone(profile);
  switch (step) {
    case 1: p.council.maxRounds = 0; return p;
    case 2:
      // Downgrade only to an allowlisted model; with an all-Opus allowlist this step is a no-op.
      for (const k of Object.keys(p.models.tiers) as (keyof Profile['models']['tiers'])[]) {
        const down = DOWN[p.models.tiers[k]];
        if (p.models.allowlist.includes(down)) p.models.tiers[k] = down;
      }
      return p;
    case 3: p.qos.reviewers = 'risk'; return p;
    default: return null;
  }
}
