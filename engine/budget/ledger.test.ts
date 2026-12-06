import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import type { ChangeState } from '../types.ts';
import { canAfford, debit, degradeStep } from './ledger.ts';
import { resolveProfile } from '../profiles/resolve.ts';
import { hardCeiling } from '../policies/policy.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const mk = (id = 'standard', spentUsd = 0): ChangeState => {
  const profile = resolveProfile(ROOT, id);
  return { id: 'b', title: 'b', target: 'demo-app', state: 'build', labels: [], profile, factoryVersion: 'v0',
    loops: { spec: 0, build: 0, review: 0 }, budget: { spentUsd, hardCeilingUsd: hardCeiling(profile.budget.maxUsd) },
    artifacts: {}, createdAt: '', updatedAt: '' };
};

test('debit accumulates and flags the 80% threshold once', () => {
  let r = debit(mk(), 7.9);
  assert.equal(r.crossedThreshold, false);
  r = debit(r.change, 0.1);
  assert.equal(r.change.budget.spentUsd, 8);
  assert.equal(r.crossedThreshold, true);
  assert.equal(debit(r.change, 1).crossedThreshold, false);
});

test('debit flags spend past the hard ceiling (P4)', () => {
  assert.equal(debit(mk('standard', 12), 0.5).overCeiling, false);
  assert.equal(debit(mk('standard', 12), 0.6).overCeiling, true);
  assert.throws(() => debit(mk(), -1));
});

test('canAfford compares against remaining budget', () => {
  assert.equal(canAfford(mk('standard', 9), 1), true);
  assert.equal(canAfford(mk('standard', 9), 1.01), false);
});

test('degrade ladder steps 1–3, then null', () => {
  const p = resolveProfile(ROOT, 'thorough');
  p.models.seatOverrides = { skeptic: 'opus' };
  p.models.tiers = { low: 'sonnet', medium: 'sonnet', high: 'opus', critical: 'fable' };
  p.models.allowlist = ['haiku', 'sonnet', 'opus', 'fable'];
  const s1 = degradeStep(p, 1)!;
  assert.equal(s1.council.maxRounds, 0);
  const s2 = degradeStep(s1, 2)!;
  assert.deepEqual(s2.models.tiers, { low: 'haiku', medium: 'haiku', high: 'sonnet', critical: 'opus' });
  assert.deepEqual(s2.models.seatOverrides, { skeptic: 'opus' }, 'pinned seats untouched');
  assert.equal(degradeStep(s2, 3)!.qos.reviewers, 'risk');
  assert.equal(degradeStep(p, 4), null);
  const opusOnly = resolveProfile(ROOT, 'thorough');
  assert.deepEqual(degradeStep(opusOnly, 2)!.models.tiers, opusOnly.models.tiers, 'never downgrades outside the allowlist');
  assert.equal(p.council.maxRounds, 2, 'input not mutated');
});
