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

/**
 * P8: the reviewer must not share the author's model *and* seat lineage (doc 04 §4).
 * Prefer a different allowlisted model. With a single-model allowlist (all-Opus profiles), the reviewer
 * keeps the model, and segregation rests on seat lineage: a different seat prompt in a fresh process.
 */
export function reviewerModel(profile: Profile, builderModel: ModelAlias | string): ModelAlias {
  const override = profile.models.seatOverrides.reviewer;
  if (override && profile.models.allowlist.includes(override)) return override;
  const pick = REVIEWER_PREFERENCE.find((m) => m !== builderModel && profile.models.allowlist.includes(m));
  if (pick) return pick;
  const same = REVIEWER_PREFERENCE.find((m) => m === builderModel && profile.models.allowlist.includes(m));
  if (!same) throw new Error(`P8: no allowlisted reviewer model for builder model '${builderModel}'`);
  return same;
}
