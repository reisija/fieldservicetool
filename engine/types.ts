// Shared contract for the K0 kernel (doc 18 §1). Every engine module imports from here.
// Node >= 23.6 runs this file directly (type stripping), so use only erasable TS:
// no enums, no namespaces, no parameter properties. Import with the .ts extension.

// ---------- States and events (doc 04 §1–2; Tier B states omitted in K0) ----------

export const STATES = [
  'draft', 'intake', 'G1_framing', 'planning', 'council', 'G2_tradeoffs',
  'spec', 'G3_spec_freeze', 'build', 'verify', 'review', 'G4_acceptance',
  'retro', 'released', 'learn', 'G5_outcome', 'done', 'blocked', 'rejected',
] as const;
export type State = (typeof STATES)[number];

export const GATE_STATES = ['G1_framing', 'G2_tradeoffs', 'G3_spec_freeze', 'G4_acceptance', 'G5_outcome'] as const;
export type GateState = (typeof GATE_STATES)[number];
export type GateId = 'G1' | 'G2' | 'G3' | 'G4' | 'G5';
// Human-readable gate names (doc 04 §3). The CLI accepts either the ID or the name.
export const GATE_NAMES: Record<GateId, string> = {
  G1: 'Framing', G2: 'Trade-offs', G3: 'Spec freeze', G4: 'Acceptance', G5: 'Outcome',
};
/** 'G3', 'g3', 'spec-freeze', 'Spec freeze', 'spec_freeze' -> 'G3'; undefined if unknown. */
export function parseGate(s: string): GateId | undefined {
  const k = s.trim().toLowerCase().replace(/[\s_-]+/g, '');
  for (const [id, name] of Object.entries(GATE_NAMES) as [GateId, string][]) {
    if (k === id.toLowerCase() || k === name.toLowerCase().replace(/[\s_-]+/g, '')) return id;
  }
  return undefined;
}
export const gateLabel = (g: GateId) => `${g} ${GATE_NAMES[g]}`;

export const AGENT_STATES = ['intake', 'planning', 'council', 'spec', 'build', 'review', 'retro', 'learn'] as const;

export type TransitionEvent =
  | 'submit'            // draft -> intake
  | 'triage_done'       // intake -> G1
  | 'approve'           // G1 -> planning|council, G3 -> build
  | 'revise'            // G1 -> intake, G3 -> spec
  | 'reject'            // G1|blocked -> rejected
  | 'consensus'         // council -> spec (only if G2 skippable, P2/P7)
  | 'open_items'        // council -> G2
  | 'decided'           // G2 -> spec, G5 -> done
  | 'single_slice'      // planning -> council
  | 'readiness_pass'    // spec -> G3
  | 'readiness_fail'    // spec -> spec (loops.spec++) or blocked at cap
  | 'builder_done'      // build -> verify
  | 'checks_pass'       // verify -> review
  | 'checks_fail'       // verify -> build (loops.build++) or blocked at cap
  | 'review_pass'       // review -> G4
  | 'review_blocking'   // review -> build (loops.review++) or blocked at cap
  | 'accept'            // G4 -> retro
  | 'reject_to_build'   // G4 -> build
  | 'reject_to_spec'    // G4 -> spec
  | 'retro_done'        // retro -> released
  | 'window_elapsed'    // released -> learn|done
  | 'metrics_read'      // learn -> G5
  | 'block'             // any agent state -> blocked (budget, loop cap, error, secret)
  | 'resume';           // blocked -> previousState

export type Actor = { kind: 'engine' } | { kind: 'human'; name: string } | { kind: 'agent'; seat: string };

// ---------- Profiles (doc 05) ----------

export type Complexity = 'low' | 'medium' | 'high' | 'critical';
export type ModelAlias = 'haiku' | 'sonnet' | 'opus' | 'fable';

export interface Profile {
  id: string;                                   // 'fast' | 'standard' | 'thorough' | custom
  budget: { maxUsd: number; perCallMaxUsd: number; onThreshold: 'pause' | 'degrade'; thresholdPct: number };
  planning: { enabled: boolean; maxSlices: number };
  council: { seats: string[]; maxRounds: number; earlyStopOnConsensus: boolean };
  models: {
    tiers: Record<Complexity, ModelAlias>;
    seatOverrides: Record<string, ModelAlias>;
    allowlist: ModelAlias[];                    // negative control: any other model is refused
    fallback?: ModelAlias;
  };
  qos: {
    readinessThreshold: number;                 // 0–100
    loopCaps: { spec: number; build: number; review: number };
    reviewers: 'risk' | 'all' | string[];
    gates: { G2: 'always' | 'on-open-items' | 'skip-if-consensus' };
  };
  retro: { enabled: boolean };
  learn: { enabled: boolean; windowDays: number };
  twins?: { enabled: boolean };                 // P28: advisory twin suggestions at gates (default on)
  templates: Record<string, string>;            // artifact -> 'id@version'
}

// ---------- Change state (work/<id>/state.json) ----------

export type Target = 'factory' | 'demo-app';

export interface ChangeState {
  id: string;                                   // e.g. 'A1-tenancy' or 'c-20261206-0001'
  title: string;
  target: Target;
  state: State;
  previousState?: State;                        // set when entering 'blocked'
  blockedReason?: string;
  labels: string[];                             // money, tenancy, factory-kernel, ...
  complexity?: Complexity;
  profile: Profile;                             // resolved + clamped snapshot (taken at creation, re-snapshotted at G1)
  factoryVersion: string;                       // 'v0' in K0
  loops: { spec: number; build: number; review: number };
  budget: { spentUsd: number; hardCeilingUsd: number };   // hardCeiling = profile.budget.maxUsd * 1.25 (P4)
  artifacts: Record<string, string>;            // logical name -> path relative to work/<id>/
  createdAt: string;
  updatedAt: string;
}

// ---------- Policy (doc 04 §4) ----------

export interface PolicyViolation { rule: string; message: string }   // rule: 'P1'..'P28'

export interface TransitionResult {
  ok: boolean;
  from: State;
  to?: State;
  violations: PolicyViolation[];
  sideEffects: { incrementLoop?: 'spec' | 'build' | 'review'; blockedReason?: string };
}

export interface TransitionContext {
  actor: Actor;
  gateDecision?: GateDecision;                  // required for gate events
  openItems?: number;                           // council outcome
  readinessScore?: number;
  randomAudit?: () => number;                   // P7: returns [0,1); injectable for tests
}

// ---------- Gates ----------

export interface GateDecision {
  gate: GateId;
  decision: 'approve' | 'revise' | 'reject' | 'accept' | 'reject_to_build' | 'reject_to_spec' | 'decided';
  approver: string;                             // required, non-empty
  notes?: string;
  choices?: Record<string, string>;             // G2: open item id -> chosen option
  ts: string;
}

// ---------- Stores (doc 14 §8) ----------

export interface AuditRecord {
  ts: string;
  changeId: string;
  type: 'transition' | 'gate.decided' | 'policy.violation' | 'budget.debit' | 'budget.degraded' | 'loop.capped' | 'waiver' | 'created' | 'twin.suggested' | 'synced';
  actor: Actor;
  data: Record<string, unknown>;
  prevHash: string;                             // sha256 hex of the previous line, '0'.repeat(64) for the first
  hash: string;                                 // sha256 hex of this record without the `hash` field
}

export interface TelemetryEvent {
  ts: string;
  name: string;                                 // doc 13 §4 names: change.created, change.transitioned, gate.opened, gate.decided, agent.call.completed, ...
  change_id: string;
  profile: string;
  labels: string[];
  state: State;
  actor: string;
  props: Record<string, unknown>;
}

// ---------- Agent runner (doc 03 §4) ----------

export interface SeatCall {
  changeId: string;
  seat: string;                                 // triage, pm, architect, skeptic, spec-writer, builder, reviewer
  model: ModelAlias;
  allowedModels: ModelAlias[];                  // from profile.models.allowlist
  prompt: string;
  schema: object;                               // JSON Schema for structured_output
  perCallMaxUsd: number;
  tools: string[];                              // [] = no tools; builder gets Read/Edit/Write/Glob/Grep/Bash(npm test:*)
  permissionMode: 'default' | 'acceptEdits' | 'dontAsk';
  cwd: string;
  timeoutMs?: number;
}

export interface SeatResult {
  ok: boolean;
  output: any;                                  // parsed structured_output
  usd: number;                                  // total_cost_usd
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number };
  durationMs: number;
  model: string;                                // concrete model id reported by the CLI
  promptHash: string;                           // sha256 of prompt
  traceId: string;
  error?: string;
  permissionDenials: unknown[];
}

// Executes one `claude -p` call. Injectable so tests never spend money.
export type Executor = (args: string[], opts: { cwd: string; input: string; timeoutMs: number }) =>
  Promise<{ exitCode: number; stdout: string; stderr: string }>;

// ---------- Gate runner (doc 04, doc 14 §9) ----------

export interface CheckResult { name: string; pass: boolean; detail?: string; verdict?: string }

export interface GateRunInput {
  worktree: string;                             // absolute path
  baseRef: string;                              // git ref the change started from
  command: string[];                            // e.g. ['npm', 'run', 'check']
  protectedPaths: string[];                     // globs the diff may not touch (legacy/, acceptance tests, bench/ for kernel changes)
  allowedPaths?: string[];                      // globs the diff must stay within (work-order scope), optional
  amendedPaths?: string[];                      // exact protected paths a human authorized this change to amend (audited waiver)
  timeoutMs?: number;
}

export interface GateRunResult {
  pass: boolean;
  blocking: boolean;                            // true for secret-scan failure (P6): no retry
  checks: CheckResult[];
  changedFiles: string[];
  runId: string;
}
