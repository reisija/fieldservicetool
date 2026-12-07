import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GateDecision } from './types.ts';
import { authorizeAmendment, debitCall, raiseBudget, recordGate, transition } from './engine.ts';
import { createChange, loadChange, readAudit, readTelemetry, saveChange, verifyAuditChain, workDir } from './store/store.ts';
import { resolveProfile } from './profiles/resolve.ts';

const ROOT = join(import.meta.dirname, '..');
const ENGINE = { kind: 'engine' } as const;
const setup = (profileId = 'standard', labels: string[] = []) => {
  const root = mkdtempSync(join(tmpdir(), 'its-engine-'));
  createChange(root, { id: 'c1', title: 'T', target: 'demo-app', profile: resolveProfile(ROOT, profileId), labels });
  return root;
};
const gd = (gate: GateDecision['gate'], decision: GateDecision['decision'], approver = 'pat'): GateDecision =>
  ({ gate, decision, approver, ts: new Date().toISOString() });

test('crash-resume: state survives a reload from disk', () => {
  const root = setup();
  transition(root, 'c1', 'submit', { actor: ENGINE });
  const r = transition(root, 'c1', 'triage_done', { actor: ENGINE });
  const reloaded = loadChange(root, 'c1');
  assert.equal(reloaded.state, 'G1_framing');
  assert.deepEqual(reloaded, r.change);
  assert.equal(verifyAuditChain(root, 'c1').ok, true);
  const names = readTelemetry(root, 'c1').map((e) => e.name);
  assert.deepEqual(names, ['change.transitioned', 'change.transitioned', 'gate.opened']);
});

test('refusal is audited as policy.violation and state is unchanged', () => {
  const root = setup();
  const r = transition(root, 'c1', 'submit', { actor: { kind: 'agent', seat: 'pm' } });
  assert.equal(r.ok, false);
  assert.equal(loadChange(root, 'c1').state, 'draft');
  const last = readAudit(root, 'c1').at(-1)!;
  assert.equal(last.type, 'policy.violation');
  assert.equal((last.data.violations as any[])[0].rule, 'P1');
});

test('happy path to G3 via recordGate; engine cannot decide G3 (P5)', () => {
  const root = setup();
  transition(root, 'c1', 'submit', { actor: ENGINE });
  transition(root, 'c1', 'triage_done', { actor: ENGINE });
  assert.equal(recordGate(root, 'c1', gd('G1', 'approve')).change.state, 'council');
  assert.ok(existsSync(join(workDir(root, 'c1'), 'gates', 'G1.json')));
  assert.equal(transition(root, 'c1', 'open_items', { actor: ENGINE }).change.state, 'G2_tradeoffs');
  assert.equal(recordGate(root, 'c1', gd('G2', 'decided')).change.state, 'spec');
  assert.equal(transition(root, 'c1', 'readiness_pass', { actor: ENGINE, readinessScore: 85 }).change.state, 'G3_spec_freeze');

  const r = recordGate(root, 'c1', gd('G3', 'approve', 'engine'), { actor: ENGINE });
  assert.equal(r.ok, false);
  assert.equal(r.violations[0].rule, 'P5');
  assert.ok(!existsSync(join(workDir(root, 'c1'), 'gates', 'G3.json')), 'refused decision writes no gate file');
  assert.equal(recordGate(root, 'c1', gd('G3', 'approve')).change.state, 'build');
  assert.equal(verifyAuditChain(root, 'c1').ok, true);
});

test('loop cap: verify fails until blocked with loop-cap:build, then resume', () => {
  const root = setup('fast');   // build cap 2
  saveChange(root, { ...loadChange(root, 'c1'), state: 'verify' });
  assert.equal(transition(root, 'c1', 'checks_fail', { actor: ENGINE }).change.loops.build, 1);
  transition(root, 'c1', 'builder_done', { actor: ENGINE });
  transition(root, 'c1', 'checks_fail', { actor: ENGINE });
  transition(root, 'c1', 'builder_done', { actor: ENGINE });
  const r = transition(root, 'c1', 'checks_fail', { actor: ENGINE });
  assert.equal(r.change.state, 'blocked');
  assert.equal(r.change.blockedReason, 'loop-cap:build');
  assert.equal(r.change.previousState, 'verify');
  assert.ok(readTelemetry(root, 'c1').some((e) => e.name === 'loop.capped'));
  const back = transition(root, 'c1', 'resume', { actor: { kind: 'human', name: 'pat' } });
  assert.equal(back.change.state, 'verify');
  assert.equal(back.change.previousState, undefined);
});

test('P4: budget ceiling blocks the change', () => {
  const root = setup('fast');   // maxUsd 3 → ceiling 3.75, degrade at threshold
  saveChange(root, { ...loadChange(root, 'c1'), state: 'build' });
  const a = debitCall(root, 'c1', 3.7, { seat: 'builder', model: 'sonnet' });
  assert.equal(a.change.state, 'build');
  const b = debitCall(root, 'c1', 0.1, { seat: 'builder' });
  assert.equal(b.overCeiling, true);
  assert.equal(b.change.state, 'blocked');
  assert.equal(b.change.blockedReason, 'budget-ceiling');
  assert.ok(readAudit(root, 'c1').some((r) => r.type === 'budget.debit'));
  assert.equal(verifyAuditChain(root, 'c1').ok, true);
});

test('pause profile blocks at threshold; degrade profile degrades instead', () => {
  const root = setup('standard');   // 80% of 10 = 8, pause
  saveChange(root, { ...loadChange(root, 'c1'), state: 'council' });
  assert.equal(debitCall(root, 'c1', 8).change.blockedReason, 'budget-threshold');

  const root2 = setup('fast');      // 80% of 3 = 2.4, degrade
  saveChange(root2, { ...loadChange(root2, 'c1'), state: 'council' });
  const d = debitCall(root2, 'c1', 2.5, { projectedUsd: 1 });
  assert.equal(d.change.state, 'council');
  assert.equal(d.change.profile.models.tiers.medium, 'opus', 'all-Opus allowlist: the model step is a no-op');
  assert.equal(readAudit(root2, 'c1').filter((r) => r.type === 'budget.degraded').length, 3);
});

test('raiseBudget (P14): needs a human and a reason, raises the ceiling, audits a waiver, keeps state', () => {
  const root = setup();
  const before = loadChange(root, 'c1');
  assert.throws(() => raiseBudget(root, 'c1', { maxUsd: 50, by: 'pat', reason: ' ' }), /reason/);
  assert.throws(() => raiseBudget(root, 'c1', { maxUsd: 50, by: '', reason: 'r' }), /approver/);
  assert.throws(() => raiseBudget(root, 'c1', { maxUsd: before.profile.budget.maxUsd, by: 'pat', reason: 'r' }), /must exceed/);
  const c = raiseBudget(root, 'c1', { maxUsd: 50, by: 'pat', reason: 'one more spec loop' });
  assert.equal(c.profile.budget.maxUsd, 50);
  assert.equal(c.budget.hardCeilingUsd, 62.5);
  assert.equal(c.state, before.state);
  const last = readAudit(root, 'c1').at(-1)!;
  assert.equal(last.type, 'waiver');
  assert.equal(last.data.kind, 'budget-raise');
  assert.equal(last.data.reason, 'one more spec loop');
  assert.equal(verifyAuditChain(root, 'c1').ok, true);
});

test('gates can be named: parseGate accepts IDs and names, gateLabel shows both', async () => {
  const { parseGate, gateLabel } = await import('./types.ts');
  assert.equal(parseGate('G3'), 'G3');
  assert.equal(parseGate('spec-freeze'), 'G3');
  assert.equal(parseGate('Spec freeze'), 'G3');
  assert.equal(parseGate('trade_offs'), 'G2');
  assert.equal(parseGate('acceptance'), 'G4');
  assert.equal(parseGate('nope'), undefined);
  assert.equal(gateLabel('G3'), 'G3 Spec freeze');
});

test('authorizeAmendment: human, reason, acceptance tests only, never oracle/parity/bench or own locked tests', () => {
  const root = setup();
  const p = 'demo-app/test/acceptance/a1.16.acceptance.test.ts';
  assert.throws(() => authorizeAmendment(root, 'c1', { path: p, by: 'pat', reason: '' }), /reason/);
  assert.throws(() => authorizeAmendment(root, 'c1', { path: 'demo-app/legacy/royalty-fixtures.json', by: 'pat', reason: 'r' }), /never amendable/);
  assert.throws(() => authorizeAmendment(root, 'c1', { path: 'demo-app/test/parity/royalty.parity.test.ts', by: 'pat', reason: 'r' }), /never amendable/);
  assert.throws(() => authorizeAmendment(root, 'c1', { path: 'bench/x.acceptance.test.ts', by: 'pat', reason: 'r' }), /never amendable/);
  assert.throws(() => authorizeAmendment(root, 'c1', { path: 'demo-app/src/db.ts', by: 'pat', reason: 'r' }), /only acceptance tests/);
  const c = loadChange(root, 'c1');
  writeFileSync(join(workDir(root, 'c1'), 'hashes.json'), JSON.stringify({ 'demo-app/test/acceptance/own.acceptance.test.ts': 'h' }));
  saveChange(root, { ...c, artifacts: { ...c.artifacts, 'acceptance-hashes': 'hashes.json' } });
  assert.throws(() => authorizeAmendment(root, 'c1', { path: 'demo-app/test/acceptance/own.acceptance.test.ts', by: 'pat', reason: 'r' }), /own locked/);
  authorizeAmendment(root, 'c1', { path: p, by: 'pat', reason: 'add 3 routes to COVERED' });
  const last = readAudit(root, 'c1').at(-1)!;
  assert.equal(last.type, 'waiver');
  assert.equal(last.data.kind, 'protected-amendment');
  assert.equal(last.data.path, p);
  assert.equal(verifyAuditChain(root, 'c1').ok, true);
});

test('G1 re-snapshot keeps an audited budget raise', async () => {
  const { onGateDecided } = await import('./orchestrator/stages.ts');
  const root = setup();
  raiseBudget(root, 'c1', { maxUsd: 77, by: 'pat', reason: 'r' });
  await onGateDecided(root, root, 'c1', gd('G1', 'approve'), { home: ROOT });
  assert.equal(loadChange(root, 'c1').profile.budget.maxUsd, 77);
  assert.equal(loadChange(root, 'c1').budget.hardCeilingUsd, 96.25);
});

test('raiseLoopCap: human, reason, above current, within hard max; audited waiver', async () => {
  const { raiseLoopCap } = await import('./engine.ts');
  const root = setup();
  const cap = loadChange(root, 'c1').profile.qos.loopCaps.build;
  assert.throws(() => raiseLoopCap(root, 'c1', { kind: 'build', to: cap + 1, by: 'pat', reason: '' }), /reason/);
  assert.throws(() => raiseLoopCap(root, 'c1', { kind: 'build', to: cap, by: 'pat', reason: 'r' }), /must exceed/);
  assert.throws(() => raiseLoopCap(root, 'c1', { kind: 'build', to: 999, by: 'pat', reason: 'r' }), /hard maximum/);
  const c = raiseLoopCap(root, 'c1', { kind: 'build', to: cap + 1, by: 'pat', reason: 'one more try' });
  assert.equal(c.profile.qos.loopCaps.build, cap + 1);
  const last = readAudit(root, 'c1').at(-1)!;
  assert.equal(last.type, 'waiver');
  assert.equal(last.data.kind, 'loop-cap-raise');
  assert.equal(verifyAuditChain(root, 'c1').ok, true);
});
