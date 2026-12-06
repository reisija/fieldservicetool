// Non-overridable policy rules (doc 04 §4). Profiles cannot relax these.
import type { ModelAlias, Profile } from '../types.ts';

export const LOOP_HARD_MAX = { spec: 4, build: 5, review: 3 } as const;   // P3
export const CEILING_FACTOR = 1.25;                                       // P4
export const AUDIT_RATE = 0.2;                                            // P7
export const G2_FORCING_LABELS = ['money', 'tenancy', 'factory-kernel'];  // P2, P18

/** P3: loop caps never exceed the hard maximums; other numeric fields kept in range. */
export function clampProfile(p: Profile): Profile {
  const c = structuredClone(p);
  for (const k of ['spec', 'build', 'review'] as const) {
    c.qos.loopCaps[k] = Math.max(0, Math.min(c.qos.loopCaps[k], LOOP_HARD_MAX[k]));
  }
  c.council.maxRounds = Math.max(0, Math.min(c.council.maxRounds, 3));
  c.qos.readinessThreshold = Math.max(0, Math.min(c.qos.readinessThreshold, 100));
  return c;
}

/** P2/P18: money, tenancy, and factory-kernel labels force G2 to 'always'. */
export function effectiveG2(profile: Profile, labels: string[]): Profile['qos']['gates']['G2'] {
  return labels.some((l) => G2_FORCING_LABELS.includes(l)) ? 'always' : profile.qos.gates.G2;
}

/** P4: hard ceiling = maxUsd × 1.25. */
export function hardCeiling(maxUsd: number): number {
  return Math.round(maxUsd * CEILING_FACTOR * 1e6) / 1e6;
}

export class ModelNotAllowedError extends Error {
  readonly code = 'MODEL_NOT_ALLOWED';
  readonly model: string;
  constructor(model: string, allowlist: readonly string[]) {
    super(`model '${model}' is not in the allowlist [${allowlist.join(', ')}]`);
    this.name = 'ModelNotAllowedError';
    this.model = model;
  }
}

/** Negative control (doc 14 §9): any model outside the profile allowlist is refused. */
export function assertModelAllowed(model: string, allowlist: readonly ModelAlias[]): asserts model is ModelAlias {
  if (!(allowlist as readonly string[]).includes(model)) throw new ModelNotAllowedError(model, allowlist);
}

// Kernel-protected paths (doc 18 §3).
export const KERNEL_GLOBS = [
  'engine/state-machine/**', 'engine/policies/**', 'engine/gate-runner/**', 'engine/budget/**',
  'bench/**', 'company-os/constitution.md',
];

function globToRegExp(glob: string): RegExp {
  const re = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*');
  return new RegExp(`^${re}$`);
}
const KERNEL_RES = KERNEL_GLOBS.map(globToRegExp);

export function isKernelPath(path: string): boolean {
  const p = path.replace(/\\/g, '/').replace(/^\.\//, '');
  return KERNEL_RES.some((re) => re.test(p));
}

/** P18: label applied automatically by path. */
export function kernelLabels(changedPaths: string[]): string[] {
  return changedPaths.some(isKernelPath) ? ['factory-kernel'] : [];
}
