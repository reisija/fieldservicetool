// Transition table (doc 04 §2) and the pure applyEvent. No IO here: the engine applies results.
import { AGENT_STATES, GATE_STATES } from '../types.ts';
import type {
  ChangeState, GateId, State, TransitionContext, TransitionEvent, TransitionResult,
} from '../types.ts';
import { AUDIT_RATE, LOOP_HARD_MAX, effectiveG2 } from '../policies/policy.ts';

export type Guard =
  | 'always' | 'planningEnabled' | 'planningDisabled' | 'notesRequired'
  | 'g2Skippable' | 'g2Required' | 'readinessThreshold'
  | 'loopCap:spec' | 'loopCap:build' | 'loopCap:review'
  | 'learnEnabled' | 'learnDisabled' | 'previousState' | 'respecAllowed';

export interface Transition { from: State; event: TransitionEvent; to: State | 'previous'; guard: Guard }

/** Local extension: TransitionContext has no field for why a 'block' happened. */
export type EngineContext = TransitionContext & { reason?: string };

/** TransitionResult plus informational notes (e.g. P7 audit forced G2). */
export type Result = TransitionResult & { notes: string[] };

const t = (from: State, event: TransitionEvent, to: State | 'previous', guard: Guard = 'always'): Transition =>
  ({ from, event, to, guard });

export const BLOCKABLE_STATES: State[] = [...AGENT_STATES, 'verify'];

export const TRANSITIONS: Transition[] = [
  t('draft', 'submit', 'intake'),
  t('intake', 'triage_done', 'G1_framing'),
  t('G1_framing', 'approve', 'planning', 'planningEnabled'),
  t('G1_framing', 'approve', 'council', 'planningDisabled'),
  t('G1_framing', 'revise', 'intake', 'notesRequired'),
  t('G1_framing', 'reject', 'rejected'),
  t('planning', 'single_slice', 'council'),
  t('council', 'consensus', 'spec', 'g2Skippable'),
  t('council', 'consensus', 'G2_tradeoffs', 'g2Required'),
  t('council', 'open_items', 'G2_tradeoffs'),
  t('G2_tradeoffs', 'decided', 'spec'),
  t('spec', 'readiness_pass', 'G3_spec_freeze', 'readinessThreshold'),
  t('spec', 'readiness_fail', 'spec', 'loopCap:spec'),
  t('G3_spec_freeze', 'approve', 'build'),
  t('G3_spec_freeze', 'revise', 'spec'),
  t('build', 'builder_done', 'verify'),
  t('verify', 'checks_pass', 'review'),
  t('verify', 'checks_fail', 'build', 'loopCap:build'),
  t('review', 'review_pass', 'G4_acceptance'),
  t('review', 'review_blocking', 'build', 'loopCap:review'),
  t('G4_acceptance', 'accept', 'retro'),
  t('G4_acceptance', 'reject_to_build', 'build'),
  t('G4_acceptance', 'reject_to_spec', 'spec'),
  t('retro', 'retro_done', 'released'),
  t('released', 'window_elapsed', 'learn', 'learnEnabled'),
  t('released', 'window_elapsed', 'done', 'learnDisabled'),
  t('learn', 'metrics_read', 'G5_outcome'),
  t('G5_outcome', 'decided', 'done'),
  ...BLOCKABLE_STATES.map((s) => t(s, 'block', 'blocked')),
  t('blocked', 'resume', 'previous', 'previousState'),
  t('blocked', 'reject', 'rejected'),
  // A spec defect found after the freeze (e.g. a locked test that can't pass): a human sends it back to spec with a reason.
  t('blocked', 'reject_to_spec', 'spec', 'respecAllowed'),
];

export const TERMINAL_STATES: State[] = ['done', 'rejected'];
const isGate = (s: State) => (GATE_STATES as readonly string[]).includes(s);
const gateIdOf = (s: State) => s.slice(0, 2) as GateId;

function refuse(from: State, rule: string, message: string): Result {
  return { ok: false, from, violations: [{ rule, message }], sideEffects: {}, notes: [] };
}

/** P7 + P2: would this change skip G2 on consensus? */
function g2Skippable(change: ChangeState, ctx: TransitionContext, notes: string[]): boolean {
  if (effectiveG2(change.profile, change.labels) !== 'skip-if-consensus') return false;
  const roll = (ctx.randomAudit ?? Math.random)();
  if (roll < AUDIT_RATE) { notes.push('P7: random audit forced G2'); return false; }
  return true;
}

function guardPasses(g: Guard, change: ChangeState, ctx: EngineContext, notes: string[]): boolean {
  switch (g) {
    case 'always': return true;
    case 'planningEnabled': return change.profile.planning.enabled;
    case 'planningDisabled': return !change.profile.planning.enabled;
    case 'notesRequired': return !!ctx.gateDecision?.notes?.trim();
    case 'g2Skippable': return g2Skippable(change, ctx, notes);
    case 'g2Required': return true;   // fallback row after g2Skippable
    case 'readinessThreshold':
      return typeof ctx.readinessScore === 'number' && ctx.readinessScore >= change.profile.qos.readinessThreshold;
    case 'learnEnabled': return change.profile.learn.enabled;
    case 'learnDisabled': return !change.profile.learn.enabled;
    case 'previousState': return !!change.previousState;
    case 'respecAllowed': return ctx.actor.kind === 'human' && ['build', 'verify', 'review'].includes(change.previousState ?? '') && !!ctx.reason?.trim();
    default: return true;             // loop caps are handled in applyEvent (they redirect, not refuse)
  }
}

export function loopCap(change: ChangeState, kind: 'spec' | 'build' | 'review'): number {
  return Math.min(change.profile.qos.loopCaps[kind], LOOP_HARD_MAX[kind]);
}

export function applyEvent(change: ChangeState, event: TransitionEvent, ctx: EngineContext): Result {
  const from = change.state;
  const { actor } = ctx;

  if (TERMINAL_STATES.includes(from)) return refuse(from, 'terminal', `'${from}' is terminal`);
  if (actor.kind === 'agent') return refuse(from, 'P1', `agent '${actor.seat}' cannot transition state`);

  const rows = TRANSITIONS.filter((r) => r.from === from && r.event === event);
  if (rows.length === 0) return refuse(from, 'no-transition', `no transition '${event}' from '${from}'`);

  const gateEvent = isGate(from);
  const humanAllowed = gateEvent || (from === 'blocked' && (event === 'resume' || event === 'reject' || event === 'reject_to_spec'));
  if (actor.kind === 'human' && !humanAllowed) {
    return refuse(from, 'P1', `human '${actor.name}' may only decide gates or resume/reject blocked changes`);
  }

  if (gateEvent) {
    const gate = gateIdOf(from);
    if ((gate === 'G3' || gate === 'G4') && actor.kind !== 'human') {
      return refuse(from, 'P5', `${gate} can never be auto-approved`);
    }
    const d = ctx.gateDecision;
    if (!d || !d.approver?.trim()) return refuse(from, 'gate-decision', `${gate} needs a decision with a named approver`);
    if (/^twin\b/i.test(d.approver.trim()) || (actor.kind === 'human' && /^twin\b/i.test(actor.name.trim()))) {
      return refuse(from, 'P28', `twins advise, never decide: '${d.approver}' cannot record ${gate}`);
    }
    if (d.gate !== gate) return refuse(from, 'gate-decision', `decision is for ${d.gate}, change is at ${gate}`);
    if (d.decision !== event) return refuse(from, 'gate-decision', `decision '${d.decision}' does not match event '${event}'`);
  }

  const notes: string[] = [];
  const row = rows.find((r) => guardPasses(r.guard, change, ctx, notes));
  if (!row) return refuse(from, 'guard', `guard '${rows.map((r) => r.guard).join('|')}' refused '${event}' from '${from}'`);

  if (row.guard.startsWith('loopCap:')) {
    const kind = row.guard.slice(8) as 'spec' | 'build' | 'review';
    if (change.loops[kind] >= loopCap(change, kind)) {
      return { ok: true, from, to: 'blocked', violations: [], sideEffects: { blockedReason: `loop-cap:${kind}` }, notes };
    }
    return { ok: true, from, to: row.to as State, violations: [], sideEffects: { incrementLoop: kind }, notes };
  }

  if (row.to === 'previous') return { ok: true, from, to: change.previousState!, violations: [], sideEffects: {}, notes };
  if (row.to === 'blocked') {
    return { ok: true, from, to: 'blocked', violations: [], sideEffects: { blockedReason: ctx.reason ?? 'error' }, notes };
  }
  return { ok: true, from, to: row.to, violations: [], sideEffects: {}, notes };
}
