// Model routing (doc 05 §2, doc 03 §4) and P8 segregation of duties.
import type { Complexity, ModelAlias, Profile } from '../types.ts';
import { assertModelAllowed } from '../policies/policy.ts';

/** seatOverrides[seat] ?? tiers[complexity ?? 'medium']; refused unless allowlisted. */
export function modelFor(profile: Profile, seat: string, complexity?: Complexity): ModelAlias {
  const m = profile.models.seatOverrides[seat] ?? profile.models.tiers[complexity ?? 'medium'];
  assertModelAllowed(m, profile.models.allowlist);
  return m;
}

const REVIEWER_PREFERENCE: ModelAlias[] = ['opus', 'sonnet', 'haiku', 'fable'];

/** P8: an allowlisted model that differs from the builder's (prefer opus, then sonnet). */
export function reviewerModel(profile: Profile, builderModel: ModelAlias | string): ModelAlias {
  const override = profile.models.seatOverrides.reviewer;
  if (override && override !== builderModel && profile.models.allowlist.includes(override)) return override;
  const pick = REVIEWER_PREFERENCE.find((m) => m !== builderModel && profile.models.allowlist.includes(m));
  if (!pick) throw new Error(`P8: no allowlisted reviewer model differs from builder model '${builderModel}'`);
  return pick;
}
