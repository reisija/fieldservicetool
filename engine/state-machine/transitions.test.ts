import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { STATES } from '../types.ts';
import type { ChangeState, GateDecision, GateId, State, TransitionEvent } from '../types.ts';
import { TERMINAL_STATES, TRANSITIONS, applyEvent } from './transitions.ts';
import type { EngineContext, Transition } from './transitions.ts';
import { resolveProfile } from '../profiles/resolve.ts';

const ROOT = join(import.meta.dirname, '..', '..');

function mkChange(state: State, over: Partial<ChangeState> = {}, profileId = 'standard'): ChangeState {
  const profile = resolveProfile(ROOT, profileId);
  return {
    id: 't', title: 't', target: 'demo-app', state, labels: [], profile, factoryVersion: 'v0',
    loops: { spec: 0, build: 0, review: 0 }, budget: { spentUsd: 0, hardCeilingUsd: 12.5 },
    artifacts: {}, createdAt: '', updatedAt: '', ...over,
  };
}
const gd = (gate: GateId, decision: GateDecision['decision'], approver = 'pat', notes?: string): GateDecision =>
  ({ gate, decision, approver, notes, ts: '2026-12-06T00:00:00Z' });
const ENGINE = { kind: 'engine' } as const;
const PAT = { kind: 'human', name: 'pat' } as const;

/** Build a change + context that satisfies the row's guard. */
function setup(row: Transition): { change: ChangeState; ctx: EngineContext } {
  const change = mkChange(row.from);
  const isGate = row.from.startsWith('G');
  const ctx: EngineContext = { actor: isGate || row.from === 'blocked' ? PAT : ENGINE };
  if (isGate) ctx.gateDecision = gd(row.from.slice(0, 2) as GateId, row.event as GateDecision['decision'], 'pat', 'notes');
  switch (row.guard) {
    case 'planningEnabled': change.profile.planning.enabled = true; break;
    case 'planningDisabled': change.profile.planning.enabled = false; break;
    case 'g2Skippable': change.profile.qos.gates.G2 = 'skip-if-consensus'; ctx.randomAudit = () => 0.9; break;
    case 'g2Required': change.profile.qos.gates.G2 = 'always'; break;
    case 'readinessThreshold': ctx.readinessScore = 80; break;
    case 'learnEnabled': change.profile.learn.enabled = true; break;
    case 'learnDisabled': change.profile.learn.enabled = false; break;
    case 'previousState': change.previousState = 'build'; break;
    case 'respecAllowed': change.previousState = 'build'; ctx.reason = 'locked test bug'; break;
  }
  return { change, ctx };
}

for (const row of TRANSITIONS) {
  test(`row: ${row.from} --${row.event}[${row.guard}]--> ${row.to}`, () => {
    const { change, ctx } = setup(row);
    const r = applyEvent(change, row.event, ctx);
    assert.equal(r.ok, true, JSON.stringify(r.violations));
    assert.equal(r.to, row.to === 'previous' ? 'build' : row.to);
    if (row.guard.startsWith('loopCap:')) assert.equal(r.sideEffects.incrementLoop, row.guard.slice(8));
    if (row.event === 'block') assert.equal(r.sideEffects.blockedReason, 'error');
  });
}

test('every non-terminal state has at least one outgoing row', () => {
  for (const s of STATES) if (!TERMINAL_STATES.includes(s)) assert.ok(TRANSITIONS.some((r) => r.from === s), s);
});

test('terminal states accept nothing', () => {
  for (const s of TERMINAL_STATES) {
    for (const e of ['resume', 'submit', 'reject', 'block'] as TransitionEvent[]) {
      assert.equal(applyEvent(mkChange(s), e, { actor: PAT }).ok, false);
      assert.equal(applyEvent(mkChange(s), e, { actor: ENGINE }).ok, false);
    }
  }
});

test('P1: agent actor can never transition', () => {
  const r = applyEvent(mkChange('draft'), 'submit', { actor: { kind: 'agent', seat: 'pm' } });
  assert.equal(r.ok, false);
  assert.equal(r.violations[0].rule, 'P1');
});

test('P1: human may not drive non-gate events', () => {
  const r = applyEvent(mkChange('build'), 'builder_done', { actor: PAT });
  assert.equal(r.ok, false);
  assert.equal(r.violations[0].rule, 'P1');
});

test('unknown event from state is refused', () => {
  assert.equal(applyEvent(mkChange('draft'), 'accept', { actor: ENGINE }).ok, false);
});

test('gate event without decision / empty approver / wrong gate / mismatched decision is refused', () => {
  const c = mkChange('G1_framing');
  assert.equal(applyEvent(c, 'approve', { actor: PAT }).ok, false);
  assert.equal(applyEvent(c, 'approve', { actor: PAT, gateDecision: gd('G1', 'approve', '  ') }).ok, false);
  assert.equal(applyEvent(c, 'approve', { actor: PAT, gateDecision: gd('G3', 'approve') }).ok, false);
  assert.equal(applyEvent(c, 'approve', { actor: PAT, gateDecision: gd('G1', 'reject') }).ok, false);
});

test('G1 revise requires notes', () => {
  const r = applyEvent(mkChange('G1_framing'), 'revise', { actor: PAT, gateDecision: gd('G1', 'revise') });
  assert.equal(r.ok, false);
  assert.equal(r.violations[0].rule, 'guard');
});

test('P5: engine can never decide G3 or G4', () => {
  for (const [s, g, e] of [['G3_spec_freeze', 'G3', 'approve'], ['G4_acceptance', 'G4', 'accept']] as const) {
    const r = applyEvent(mkChange(s), e, { actor: ENGINE, gateDecision: gd(g, e, 'engine') });
    assert.equal(r.ok, false);
    assert.equal(r.violations[0].rule, 'P5');
  }
});

test('readiness below threshold (or missing) is refused', () => {
  const c = mkChange('spec');
  assert.equal(applyEvent(c, 'readiness_pass', { actor: ENGINE, readinessScore: 79 }).ok, false);
  assert.equal(applyEvent(c, 'readiness_pass', { actor: ENGINE }).ok, false);
});

test('P3: loop at cap goes to blocked with loop-cap reason', () => {
  const cases = [['spec', 'readiness_fail', 'spec'], ['verify', 'checks_fail', 'build'], ['review', 'review_blocking', 'review']] as const;
  for (const [state, event, kind] of cases) {
    const c = mkChange(state);
    c.loops[kind] = c.profile.qos.loopCaps[kind];
    const r = applyEvent(c, event, { actor: ENGINE });
    assert.equal(r.to, 'blocked');
    assert.equal(r.sideEffects.blockedReason, `loop-cap:${kind}`);
    assert.equal(r.sideEffects.incrementLoop, undefined);
  }
});

test('P3: profile cap above hard max is bounded even without clamp', () => {
  const c = mkChange('verify');
  c.profile.qos.loopCaps.build = 9;
  c.loops.build = 5;
  assert.equal(applyEvent(c, 'checks_fail', { actor: ENGINE }).to, 'blocked');
});

test('P2: consensus with money or tenancy label routes to G2', () => {
  for (const label of ['money', 'tenancy']) {
    const c = mkChange('council', { labels: [label] }, 'fast');
    const r = applyEvent(c, 'consensus', { actor: ENGINE, randomAudit: () => 0.99 });
    assert.equal(r.to, 'G2_tradeoffs');
  }
});

test('P7: random audit forces G2 on a skippable consensus', () => {
  const c = mkChange('council', {}, 'fast');
  assert.equal(applyEvent(c, 'consensus', { actor: ENGINE, randomAudit: () => 0.1 }).to, 'G2_tradeoffs');
  assert.equal(applyEvent(c, 'consensus', { actor: ENGINE, randomAudit: () => 0.2 }).to, 'spec');
});

test('consensus under on-open-items still routes to G2 (only skip-if-consensus skips)', () => {
  assert.equal(applyEvent(mkChange('council'), 'consensus', { actor: ENGINE, randomAudit: () => 0.9 }).to, 'G2_tradeoffs');
});

test('block carries reason; resume without previousState is refused', () => {
  assert.equal(applyEvent(mkChange('build'), 'block', { actor: ENGINE, reason: 'budget-ceiling' }).sideEffects.blockedReason, 'budget-ceiling');
  assert.equal(applyEvent(mkChange('G3_spec_freeze'), 'block', { actor: ENGINE }).ok, false);
  assert.equal(applyEvent(mkChange('blocked'), 'resume', { actor: PAT }).ok, false);
});

test('respec: a human sends a blocked post-freeze change back to spec, only with a reason', async () => {
  const { applyEvent } = await import('./transitions.ts');
  const base: any = { state: 'blocked', previousState: 'build', loops: { spec: 0, build: 1, review: 0 }, labels: [], profile: { qos: { loopCaps: { spec: 3, build: 5, review: 3 } } } };
  const human = { kind: 'human', name: 'pat' } as const;
  assert.equal(applyEvent(base, 'reject_to_spec', { actor: human, reason: 'locked test has a path bug' }).to, 'spec');
  assert.equal(applyEvent(base, 'reject_to_spec', { actor: human, reason: ' ' }).ok, false);
  assert.equal(applyEvent({ ...base, previousState: 'council' }, 'reject_to_spec', { actor: human, reason: 'r' }).ok, false);
  assert.equal(applyEvent(base, 'reject_to_spec', { actor: { kind: 'engine' }, reason: 'r' } as any).ok, false);
});
