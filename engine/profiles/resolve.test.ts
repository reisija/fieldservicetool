import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { deepMerge, loadPreset, resolveProfile } from './resolve.ts';

const ROOT = join(import.meta.dirname, '..', '..');

test('presets match doc 05 §2', () => {
  const f = loadPreset(ROOT, 'fast'), s = loadPreset(ROOT, 'standard'), t = loadPreset(ROOT, 'thorough');
  assert.deepEqual([f.budget.maxUsd, s.budget.maxUsd, t.budget.maxUsd], [3, 10, 30]);
  assert.deepEqual([f.budget.perCallMaxUsd, s.budget.perCallMaxUsd, t.budget.perCallMaxUsd], [0.5, 1.5, 3]);
  assert.deepEqual([f.budget.onThreshold, s.budget.onThreshold, t.budget.onThreshold], ['degrade', 'pause', 'pause']);
  assert.deepEqual([f.council.seats.length, s.council.seats.length, t.council.seats.length], [3, 6, 7]); // standard gained the nfr seat (doc 12 §9)
  assert.deepEqual([f.council.maxRounds, s.council.maxRounds, t.council.maxRounds], [0, 1, 2]);
  assert.deepEqual([f.qos.readinessThreshold, s.qos.readinessThreshold, t.qos.readinessThreshold], [70, 80, 90]);
  assert.deepEqual(f.qos.loopCaps, { spec: 1, build: 2, review: 1 });
  assert.deepEqual(s.qos.loopCaps, { spec: 2, build: 3, review: 2 });
  assert.deepEqual(t.qos.loopCaps, { spec: 3, build: 5, review: 3 });
  assert.deepEqual([f.qos.gates.G2, s.qos.gates.G2, t.qos.gates.G2], ['skip-if-consensus', 'on-open-items', 'always']);
  assert.deepEqual([f.planning.enabled, s.planning.enabled, t.planning.enabled], [false, false, true]);
  for (const p of [f, s, t]) {
    assert.equal(p.templates.intent, 'intent@1');
    for (const m of Object.values(p.models.tiers)) assert.ok(p.models.allowlist.includes(m), `${p.id}: tier ${m} not allowlisted`);
  }
});

test('deepMerge merges objects, replaces arrays', () => {
  assert.deepEqual(deepMerge({ a: { b: 1, c: 2 }, l: [1, 2] }, { a: { c: 3 }, l: [9] }), { a: { b: 1, c: 3 }, l: [9] });
});

test('intent overrides merge and are clamped (loopCaps.build=9 → 5)', () => {
  const p = resolveProfile(ROOT, 'standard', { qos: { loopCaps: { build: 9 } }, budget: { maxUsd: 15 }, planning: { enabled: true } } as any);
  assert.equal(p.qos.loopCaps.build, 5);
  assert.equal(p.qos.loopCaps.spec, 2);
  assert.equal(p.budget.maxUsd, 15);
  assert.equal(p.budget.onThreshold, 'pause');
  assert.equal(p.planning.enabled, true);
  assert.equal(p.id, 'standard');
});

test('invalid preset id is refused', () => {
  assert.throws(() => loadPreset(ROOT, '../etc'));
});
