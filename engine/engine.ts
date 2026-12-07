// The engine: the only place that mutates change state (P1). Every move is audited.
import { GATE_STATES } from './types.ts';
import type { Actor, ChangeState, GateDecision, TransitionEvent } from './types.ts';
import { applyEvent } from './state-machine/transitions.ts';
import type { EngineContext, Result } from './state-machine/transitions.ts';
import { canAfford, debit, degradeStep } from './budget/ledger.ts';
import { LOOP_HARD_MAX, hardCeiling } from './policies/policy.ts';
import { matchesAny } from './gate-runner/scans.ts';
import { actorLabel, appendAudit, appendTelemetry, loadChange, saveChange, workDir, writeGate } from './store/store.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type EngineResult = Result & { change: ChangeState };

const ENGINE: Actor = { kind: 'engine' };

function refused(root: string, change: ChangeState, event: TransitionEvent, ctx: EngineContext, r: Result): EngineResult {
  appendAudit(root, change.id, { type: 'policy.violation', actor: ctx.actor, data: { event, from: r.from, violations: r.violations } });
  appendTelemetry(root, change.id, { name: 'policy.violation', actor: actorLabel(ctx.actor), props: { event, violations: r.violations } }, change);
  return { ...r, change };
}

export function transition(root: string, id: string, event: TransitionEvent, ctx: EngineContext): EngineResult {
  const change = loadChange(root, id);
  const r = applyEvent(change, event, ctx);
  if (!r.ok || !r.to) return refused(root, change, event, ctx, r);

  const next: ChangeState = structuredClone(change);
  next.state = r.to;
  if (r.sideEffects.incrementLoop) next.loops[r.sideEffects.incrementLoop]++;
  if (r.to === 'blocked') {
    next.previousState = r.from;
    next.blockedReason = r.sideEffects.blockedReason ?? 'error';
  } else if (r.from === 'blocked') {
    delete next.previousState;
    delete next.blockedReason;
  }
  const saved = saveChange(root, next);

  const actor = actorLabel(ctx.actor);
  appendAudit(root, id, { type: 'transition', actor: ctx.actor, data: { event, from: r.from, to: r.to, sideEffects: r.sideEffects, notes: r.notes } });
  appendTelemetry(root, id, { name: 'change.transitioned', actor, props: { event, from: r.from, to: r.to, notes: r.notes } }, saved);
  if ((GATE_STATES as readonly string[]).includes(r.to)) {
    appendTelemetry(root, id, { name: 'gate.opened', actor, props: { gate: r.to.slice(0, 2) } }, saved);
  }
  if (r.sideEffects.blockedReason?.startsWith('loop-cap:')) {
    const kind = r.sideEffects.blockedReason.slice(9) as 'spec' | 'build' | 'review';
    appendAudit(root, id, { type: 'loop.capped', actor: ctx.actor, data: { kind, loops: saved.loops[kind] } });
    appendTelemetry(root, id, { name: 'loop.capped', actor, props: { kind, loops: saved.loops[kind] } }, saved);
  }
  return { ...r, change: saved };
}

/** Records a human gate decision, then applies the mapped event. Refusals write no gate file. */
export function recordGate(root: string, id: string, decision: GateDecision, extra: Partial<EngineContext> = {}): EngineResult {
  const ctx: EngineContext = { actor: { kind: 'human', name: decision.approver }, ...extra, gateDecision: decision };
  const event = decision.decision as TransitionEvent;
  const change = loadChange(root, id);
  const pre = applyEvent(change, event, ctx);   // dry run: refuse before writing gates/G<n>.json
  if (!pre.ok) return refused(root, change, event, ctx, pre);

  const path = writeGate(root, id, decision);
  appendAudit(root, id, { type: 'gate.decided', actor: ctx.actor, data: { ...decision, path } });
  appendTelemetry(root, id, { name: 'gate.decided', actor: actorLabel(ctx.actor), props: { gate: decision.gate, decision: decision.decision } }, change);
  return transition(root, id, event, ctx);
}

export interface CallMeta { seat?: string; model?: string; traceId?: string; projectedUsd?: number; [k: string]: unknown }

export function debitCall(root: string, id: string, usd: number, meta: CallMeta = {}) {
  const d = debit(loadChange(root, id), usd);
  let change = saveChange(root, d.change);
  appendAudit(root, id, { type: 'budget.debit', actor: ENGINE, data: { usd, spentUsd: change.budget.spentUsd, ...meta } });
  appendTelemetry(root, id, { name: 'agent.call.completed', props: { usd, spentUsd: change.budget.spentUsd, ...meta } }, change);

  let blocked: EngineResult | undefined;
  if (d.overCeiling) {
    blocked = transition(root, id, 'block', { actor: ENGINE, reason: 'budget-ceiling' });       // P4
  } else if (d.crossedThreshold && change.profile.budget.onThreshold === 'pause') {
    blocked = transition(root, id, 'block', { actor: ENGINE, reason: 'budget-threshold' });
  } else if (d.crossedThreshold && change.profile.budget.onThreshold === 'degrade') {
    let profile = change.profile;
    for (let step = 1; !canAfford({ ...change, profile }, meta.projectedUsd ?? 0); step++) {
      const p = degradeStep(profile, step);
      if (!p) break;
      profile = p;
      appendAudit(root, id, { type: 'budget.degraded', actor: ENGINE, data: { step } });
      appendTelemetry(root, id, { name: 'budget.degraded', props: { step } }, change);
    }
    if (profile !== change.profile) change = saveChange(root, { ...change, profile });
  }
  return { change: blocked?.change ?? change, crossedThreshold: d.crossedThreshold, overCeiling: d.overCeiling, blocked };
}

/**
 * Human-only budget raise (P14): needs a written reason, is audited as a waiver, and counts in M1.
 * Recomputes the hard ceiling (P4). Does not change state; follow with `resume` if blocked.
 */
export function raiseBudget(root: string, id: string, a: { maxUsd: number; by: string; reason: string }): ChangeState {
  if (!a.by?.trim()) throw new Error('raise budget: approver is required');
  if (!a.reason?.trim()) throw new Error('raise budget: a written reason is required (P14)');
  const change = loadChange(root, id);
  const from = change.profile.budget.maxUsd;
  if (!(a.maxUsd > from)) throw new Error(`raise budget: new max $${a.maxUsd} must exceed current $${from}`);
  const next: ChangeState = structuredClone(change);
  next.profile.budget.maxUsd = a.maxUsd;
  next.budget.hardCeilingUsd = hardCeiling(a.maxUsd);
  const saved = saveChange(root, next);
  const actor: Actor = { kind: 'human', name: a.by };
  const data = { kind: 'budget-raise', fromUsd: from, toUsd: a.maxUsd, hardCeilingUsd: saved.budget.hardCeilingUsd, spentUsd: saved.budget.spentUsd, reason: a.reason };
  appendAudit(root, id, { type: 'waiver', actor, data });
  appendTelemetry(root, id, { name: 'budget.raised', actor: actorLabel(actor), props: data }, saved);
  return saved;
}

/** Only acceptance tests of other (already accepted) changes may be amended; never the oracle, parity harness or bench. */
export const AMENDABLE = ['**/*.acceptance.test.ts'];
export const NEVER_AMENDABLE = ['demo-app/legacy/**', 'demo-app/test/parity/**', 'bench/**'];

/**
 * Human-only authorization for this change to modify one protected file (P10 waiver). Needs a written reason,
 * is audited as a waiver, and is honoured only by this change's gate runs. A change can't amend its own
 * locked acceptance tests: that is a spec change and goes back through G3.
 */
export function authorizeAmendment(root: string, id: string, a: { path: string; by: string; reason: string }): void {
  if (!a.by?.trim()) throw new Error('amend: approver is required');
  if (!a.reason?.trim()) throw new Error('amend: a written reason is required');
  const path = a.path.replace(/^\.\//, '');
  if (matchesAny(NEVER_AMENDABLE, path)) throw new Error(`amend: ${path} is never amendable (oracle, parity harness or benchmark)`);
  if (!matchesAny(AMENDABLE, path)) throw new Error(`amend: only acceptance tests can be amended, got ${path}`);
  const change = loadChange(root, id);
  if (change.artifacts['acceptance-hashes']) {
    const own = Object.keys(JSON.parse(readFileSync(join(workDir(root, id), change.artifacts['acceptance-hashes']), 'utf8')));
    if (own.includes(path)) throw new Error(`amend: ${path} is this change's own locked acceptance test; revise the spec at G3 instead`);
  }
  const actor: Actor = { kind: 'human', name: a.by };
  const data = { kind: 'protected-amendment', path, reason: a.reason };
  appendAudit(root, id, { type: 'waiver', actor, data });
  appendTelemetry(root, id, { name: 'protected.amendment.authorized', actor: actorLabel(actor), props: data }, change);
}

/**
 * Human-only: allow more spec/build/review loops after a loop cap (audited waiver, like a budget raise).
 * Raises profile.qos.loopCaps[kind] (never above LOOP_HARD_MAX). Follow with `resume`.
 */
export function raiseLoopCap(root: string, id: string, a: { kind: 'spec' | 'build' | 'review'; to: number; by: string; reason: string }): ChangeState {
  if (!a.by?.trim()) throw new Error('loops: approver is required');
  if (!a.reason?.trim()) throw new Error('loops: a written reason is required');
  const change = loadChange(root, id);
  const from = change.profile.qos.loopCaps[a.kind];
  if (!(a.to > from)) throw new Error(`loops: new ${a.kind} cap ${a.to} must exceed current ${from}`);
  if (a.to > LOOP_HARD_MAX[a.kind]) throw new Error(`loops: ${a.kind} cap ${a.to} exceeds the hard maximum ${LOOP_HARD_MAX[a.kind]}`);
  const next: ChangeState = structuredClone(change);
  next.profile.qos.loopCaps[a.kind] = a.to;
  const saved = saveChange(root, next);
  const actor: Actor = { kind: 'human', name: a.by };
  const data = { kind: 'loop-cap-raise', loop: a.kind, from, to: a.to, loops: saved.loops[a.kind], reason: a.reason };
  appendAudit(root, id, { type: 'waiver', actor, data });
  appendTelemetry(root, id, { name: 'loop.cap.raised', actor: actorLabel(actor), props: data }, saved);
  return saved;
}
