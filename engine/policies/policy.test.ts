import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ModelNotAllowedError, assertModelAllowed, clampProfile, effectiveG2, hardCeiling, isKernelPath, kernelLabels } from './policy.ts';
import { loadPreset } from '../profiles/resolve.ts';

const ROOT = join(import.meta.dirname, '..', '..');

test('clampProfile bounds loop caps to hard max', () => {
  const p = loadPreset(ROOT, 'thorough');
  p.qos.loopCaps = { spec: 10, build: 9, review: 7 };
  assert.deepEqual(clampProfile(p).qos.loopCaps, { spec: 4, build: 5, review: 3 });
  assert.equal(p.qos.loopCaps.build, 9, 'input not mutated');
});

test('effectiveG2 forces always for money/tenancy/factory-kernel', () => {
  const p = loadPreset(ROOT, 'fast');
  assert.equal(effectiveG2(p, []), 'skip-if-consensus');
  for (const l of ['money', 'tenancy', 'factory-kernel']) assert.equal(effectiveG2(p, [l]), 'always');
});

test('hardCeiling is maxUsd x 1.25', () => {
  assert.equal(hardCeiling(10), 12.5);
  assert.equal(hardCeiling(3), 3.75);
});

test('negative control: model outside allowlist throws typed error', () => {
  assert.doesNotThrow(() => assertModelAllowed('sonnet', ['haiku', 'sonnet']));
  assert.throws(() => assertModelAllowed('opus', ['haiku', 'sonnet']), ModelNotAllowedError);
  assert.throws(() => assertModelAllowed('gpt-4', ['haiku']), (e: any) => e.code === 'MODEL_NOT_ALLOWED');
});

test('kernel paths (doc 18 §3) and P18 label', () => {
  for (const p of ['engine/state-machine/transitions.ts', 'engine/policies/policy.ts', 'engine/gate-runner/x/y.ts',
    'engine/budget/ledger.ts', 'bench/a.json', 'company-os/constitution.md', './engine/budget/x.ts']) assert.ok(isKernelPath(p), p);
  for (const p of ['engine/engine.ts', 'engine/store/store.ts', 'company-os/other.md', 'demo-app/bench/x', 'engine/budgetx/a']) assert.ok(!isKernelPath(p), p);
  assert.deepEqual(kernelLabels(['demo-app/a.ts', 'bench/x']), ['factory-kernel']);
  assert.deepEqual(kernelLabels(['demo-app/a.ts']), []);
});
