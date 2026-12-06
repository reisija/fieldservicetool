// The engine: the only place that mutates change state (P1). Every move is audited.
import { GATE_STATES } from './types.ts';
import type { Actor, ChangeState, GateDecision, TransitionEvent } from './types.ts';
import { applyEvent } from './state-machine/transitions.ts';
import type { EngineContext, Result } from './state-machine/transitions.ts';
import { canAfford, debit, degradeStep } from './budget/ledger.ts';
import { hardCeiling } from './policies/policy.ts';
import { actorLabel, appendAudit, appendTelemetry, loadChange, saveChange, writeGate } from './store/store.ts';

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
