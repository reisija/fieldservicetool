// K0 orchestrator: one handler per agent state (doc 04 §1–2, doc 03 §4–5, doc 14 §1–3).
// Handlers write artifacts and call engine.transition. They never set `state` themselves (P1).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GATE_STATES, gateLabel } from '../types.ts';
import type { Actor, ChangeState, GateId, Executor, GateDecision, GateRunResult, ModelAlias, SeatResult, State, TransitionEvent } from '../types.ts';
import { debitCall, recordGate, transition } from '../engine.ts';
import type { EngineResult } from '../engine.ts';
import type { EngineContext } from '../state-machine/transitions.ts';
import { appendAudit, loadChange, saveChange, workDir, writeJsonAtomic, readJson, readAudit } from '../store/store.ts';
import { resolveProfile } from '../profiles/resolve.ts';
import { hardCeiling, kernelLabels } from '../policies/policy.ts';
import { canAfford } from '../budget/ledger.ts';
import { runSeat, TOOLS } from '../runner/runner.ts';
import { SEAT_SCHEMAS } from '../../seats/schemas.ts';
import { changedFiles, commitAll, createWorktree, diffText, removeWorktree, syncBranch, syncBranchKeepConflicts } from '../gate-runner/worktree.ts';
import { runGate } from '../gate-runner/gate.ts';
import { verifyHandoff } from '../gate-runner/handoff.ts';
import { DEFAULT_PROTECTED } from '../gate-runner/scans.ts';
import { scoreTwins, suggestTwins } from './twins.ts';
import { checkArtifact } from '../templates/check.ts';
import { buildContextPack, companyOsPath, renderPrompt } from './context.ts';
import { apiCaseGaps } from './api-case.ts';
import { deltaGaps } from './delta-check.ts';
import type { PackSection } from './context.ts';
import { modelFor, reviewerModel } from './models.ts';

export const FACTORY_HOME = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENGINE: Actor = { kind: 'engine' };

/**
 * Council seats the profile may list: a seat runs only if seats/<seat>.md exists and its output schema is the
 * council schema. A listed seat that fails either check blocks the change (no silent drop, doc 05 §2).
 */
export function councilSeatProblems(homeDir: string, seats: string[]): string[] {
  return seats.flatMap((s) => {
    if (!/^[a-z][a-z0-9-]*$/.test(s)) return [`'${s}' is not a valid seat name`];
    if (!existsSync(join(homeDir, 'seats', `${s}.md`))) return [`'${s}' has no prompt (seats/${s}.md)`];
    if (!SEAT_SCHEMAS[s]) return [`'${s}' has no schema entry (seats/schemas.ts SEAT_SCHEMAS)`];
    if (SEAT_SCHEMAS[s] !== SEAT_SCHEMAS.pm) return [`'${s}' is not a council seat (its schema is not the council schema)`];
    return [];
  });
}

export interface OrchestratorDeps {
  executor?: Executor;
  home?: string;                    // factory home: seats/, templates/, profiles/, company-os/ fallback
  randomAudit?: () => number;       // P7 roll, injectable
  parallelism?: number;             // council fan-out limit (default: profile.council.parallelism ?? all)
  gateTimeoutMs?: number;
  seatTimeoutMs?: number;
  checkCommand?: string[];          // override the target's gate command
  log?: (msg: string) => void;
}

/** Thrown inside a handler once the change has been moved to blocked (or another stop state). */
class Stopped extends Error {
  readonly result: EngineResult;
  constructor(result: EngineResult) { super('stopped'); this.result = result; }
}

// ---------- small helpers ----------

const home = (d: OrchestratorDeps) => d.home ?? FACTORY_HOME;
const sha256 = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const wpath = (root: string, id: string, rel: string) => join(workDir(root, id), rel);
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + `\n…[truncated ${s.length - n} chars]` : s);
const kebab = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'change';

const GIT_ID = ['-c', 'user.name=factory', '-c', 'user.email=factory@localhost'];
export function git(cwd: string, args: string[]): string {
  return execFileSync('git', [...GIT_ID, ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}
export function isGitRepo(dir: string): boolean {
  try { return git(dir, ['rev-parse', '--show-toplevel']).trim().length > 0; } catch { return false; }
}

/** Write an artifact file under work/<id>/ and register it. Artifacts only: never touches state. */
export function putArtifact(root: string, id: string, name: string, rel: string, content: unknown): string {
  const p = wpath(root, id, rel);
  mkdirSync(dirname(p), { recursive: true });
  if (typeof content === 'string') writeFileSync(p, content);
  else writeJsonAtomic(p, content);
  setArtifact(root, id, name, rel);
  return p;
}
export function setArtifact(root: string, id: string, name: string, value: string): void {
  const c = loadChange(root, id);
  if (c.artifacts[name] === value) return;
  saveChange(root, { ...c, artifacts: { ...c.artifacts, [name]: value } });
}
function readArtifactJson<T = any>(root: string, id: string, name: string): T | undefined {
  const rel = loadChange(root, id).artifacts[name];
  if (!rel) return undefined;
  const p = wpath(root, id, rel);
  return existsSync(p) ? readJson<T>(p) : undefined;
}
function artifactSection(root: string, id: string, name: string, title = name): PackSection[] {
  const rel = loadChange(root, id).artifacts[name];
  return rel && existsSync(wpath(root, id, rel)) ? [{ title, path: wpath(root, id, rel) }] : [];
}

/** Protected paths a human authorized this change to amend (audit waivers, kind protected-amendment). */
export function amendedPathsOf(root: string, id: string): { path: string; reason: string; by: string }[] {
  return readAudit(root, id).filter((a) => a.type === 'waiver' && a.data.kind === 'protected-amendment')
    .map((a) => ({ path: String(a.data.path), reason: String(a.data.reason), by: a.actor.kind === 'human' ? a.actor.name : '?' }));
}
function amendmentSections(root: string, id: string): PackSection[] {
  const am = amendedPathsOf(root, id);
  return am.length ? [{ title: 'Authorized protected-file amendments (only these files; only what the reason allows)',
    text: am.map((x) => `- ${x.path}: ${x.reason} (authorized by ${x.by})`).join('\n') }] : [];
}

/**
 * Merge main into the change's frozen base and replay the change's own commits on top (audited).
 * The change's diff and its locked acceptance tests must be identical afterwards; otherwise it refuses.
 */
export function syncWithMain(root: string, repo: string, id: string, by: string, mainRef = 'main', keepConflicts = false): { from: string; to: string; conflicts: string[] } {
  if (!by?.trim()) throw new Error('sync: --by is required');
  const c = loadChange(root, id);
  const wt = c.artifacts.worktree, branch = c.artifacts.branch, freeze = c.artifacts.specFreezeRef;
  if (!wt || !branch || !freeze) throw new Error('sync: needs a worktree and a spec freeze (after G3)');
  const locked = readArtifactJson<Record<string, string>>(root, id, 'acceptance-hashes') ?? {};
  if (keepConflicts && c.state !== 'build') throw new Error('sync --keep-conflicts: only in build (send the change back to build first), so the builder resolves the markers');
  const { newBase, conflicts } = keepConflicts ? syncBranchKeepConflicts(wt, branch, freeze, mainRef) : { ...syncBranch(wt, branch, freeze, mainRef), conflicts: [] as string[] };
  const now = hashFiles(wt, Object.keys(locked));
  const drift = Object.keys(locked).filter((f) => locked[f] !== now[f]);
  if (drift.length) throw new Error(`sync: locked acceptance tests differ after sync: ${drift.join(', ')}`);
  setArtifact(root, id, 'specFreezeRef', newBase);
  const actor: Actor = { kind: 'human', name: by };
  appendAudit(root, id, { type: 'synced', actor, data: { from: freeze, to: newBase, main: git(repo, ['rev-parse', mainRef]).trim(), conflicts } });
  if (conflicts.length) addPmNote(root, id, by, `Synced with main; resolve the merge conflict markers in: ${conflicts.join(', ')}. Keep both sides' behaviour (this change and what main added); all existing and locked acceptance tests must pass.`);
  return { from: freeze, to: newBase, conflicts };
}

/**
 * Human sends a blocked post-freeze change back to spec (a defect in the frozen spec or its locked tests).
 * Resets the worktree to the spec freeze, discarding build work, so the next G3 freezes a clean spec.
 */
export function respec(root: string, id: string, by: string, reason: string): EngineResult {
  const c = loadChange(root, id);
  const r = transition(root, id, 'reject_to_spec', { actor: { kind: 'human', name: by }, reason });
  if (!r.ok) return r;
  const wt = c.artifacts.worktree, freeze = c.artifacts.specFreezeRef;
  if (wt && freeze && existsSync(wt)) {
    git(wt, ['reset', '-q', '--hard', freeze]);
    git(wt, ['clean', '-qfd']);
  }
  const { ['verify-feedback']: _v, ['review-feedback']: _r, ...rest } = loadChange(root, id).artifacts;
  saveChange(root, { ...loadChange(root, id), artifacts: rest });
  addPmNote(root, id, by, `Back to spec after freeze: ${reason}`);
  return { ...r, change: loadChange(root, id) };
}

/** Appends a PM note (binding clarification) to work/<id>/pm-notes.json. Later spec and build packs include it. */
export function addPmNote(root: string, id: string, by: string, text: string): void {
  const notes = readArtifactJson<{ by: string; ts: string; state: State; text: string }[]>(root, id, 'pm-notes') ?? [];
  notes.push({ by, ts: new Date().toISOString(), state: loadChange(root, id).state, text });
  putArtifact(root, id, 'pm-notes', 'pm-notes.json', notes);
}

/** Latest decision file for a gate (gates/G2.json, G2-2.json, ...). */
export function latestGate(root: string, id: string, gate: string): GateDecision | undefined {
  const dir = wpath(root, id, 'gates');
  if (!existsSync(dir)) return undefined;
  const files = readdirSync(dir).map((f) => f.match(new RegExp(`^${gate}(?:-(\\d+))?\\.json$`)))
    .filter((m): m is RegExpMatchArray => !!m).sort((a, b) => Number(a[1] ?? 1) - Number(b[1] ?? 1));
  const last = files.at(-1);
  return last ? readJson<GateDecision>(join(dir, last[0])) : undefined;
}

function block(root: string, id: string, reason: string): never {
  const r = transition(root, id, 'block', { actor: ENGINE, reason });
  throw new Stopped(r);
}

function move(root: string, id: string, event: TransitionEvent, ctx: Partial<EngineContext> = {}): EngineResult {
  const r = transition(root, id, event, { actor: ENGINE, ...ctx });
  if (!r.ok) throw new Error(`engine refused '${event}': ${r.violations.map((v) => `${v.rule} ${v.message}`).join('; ')}`);
  return r;
}

export function checkCommandFor(change: ChangeState, deps: OrchestratorDeps = {}): string[] {
  if (deps.checkCommand) return deps.checkCommand;
  return change.target === 'demo-app' ? ['npm', 'run', 'check', '--prefix', 'demo-app'] : ['npm', 'run', 'check:factory'];
}

const targetRoot = (c: ChangeState) => (c.target === 'demo-app' ? 'demo-app' : '');

// ---------- seat calls ----------

/**
 * Expected cost of one call: 2× this change's average actual call cost so far, capped at the per-call
 * maximum (which --max-budget-usd enforces anyway). Before any history exists, assume the cap.
 */
export function projectedCallUsd(root: string, id: string, perCallMaxUsd: number): number {
  const debits = readAudit(root, id).filter((a) => a.type === 'budget.debit').map((a) => Number(a.data.usd) || 0);
  if (debits.length === 0) return perCallMaxUsd;
  const avg = debits.reduce((x, y) => x + y, 0) / debits.length;
  return Math.min(perCallMaxUsd, 2 * avg);
}

interface SeatJob { seat: string; schemaKey: string; prompt: string; tools: string[]; permissionMode: 'default' | 'acceptEdits' | 'dontAsk'; cwd: string; model: ModelAlias; meta?: Record<string, unknown>; timeoutMs?: number }

// The builder runs tests now (it has a scoped shell), so it needs longer than a prompt-only seat.
export const BUILDER_TIMEOUT_MS = 1_200_000;
// The spec writer emits the whole spec, design and every acceptance test in one structured output.
export const SPEC_TIMEOUT_MS = 900_000;

/**
 * Budget check → runSeat (parallel) → debit each → error / abstain handling.
 * Any stop condition transitions to blocked and throws Stopped.
 */
async function callSeats(root: string, id: string, jobs: SeatJob[], deps: OrchestratorDeps): Promise<SeatResult[]> {
  const change = loadChange(root, id);
  const per = change.profile.budget.perCallMaxUsd;
  const projected = projectedCallUsd(root, id, per) * jobs.length;
  if (!canAfford(change, projected)) block(root, id, `budget: projected $${projected.toFixed(2)} for ${jobs.length} call(s) exceeds remaining`);
  const limit = Math.max(1, deps.parallelism ?? (change.profile.council as any).parallelism ?? jobs.length);
  const traceDir = wpath(root, id, 'traces');
  const results: (SeatResult | Error)[] = new Array(jobs.length);
  for (let i = 0; i < jobs.length; i += limit) {
    const batch = jobs.slice(i, i + limit);
    const out = await Promise.all(batch.map((j) => runSeat({
      changeId: id, seat: j.seat, model: j.model, allowedModels: change.profile.models.allowlist,
      prompt: j.prompt, schema: SEAT_SCHEMAS[j.schemaKey], perCallMaxUsd: per, tools: j.tools,
      permissionMode: j.permissionMode, cwd: j.cwd, timeoutMs: deps.seatTimeoutMs ?? j.timeoutMs,
    }, { executor: deps.executor, traceDir }).catch((e: Error) => e)));
    out.forEach((r, k) => (results[i + k] = r));
  }
  // Debit everything that ran before acting on any failure, so the ledger never under-counts.
  for (let i = 0; i < jobs.length; i++) {
    const r = results[i];
    if (r instanceof Error) continue;
    deps.log?.(`  ${jobs[i].seat} (${jobs[i].model}) $${r.usd.toFixed(4)}${r.ok ? '' : ` error: ${r.error}`}`);
    const d = debitCall(root, id, r.usd, { seat: jobs[i].seat, model: r.model, alias: jobs[i].model, traceId: r.traceId, projectedUsd: per, ...jobs[i].meta });
    if (d.blocked) throw new Stopped(d.blocked);
  }
  for (let i = 0; i < jobs.length; i++) {
    const r = results[i];
    if (r instanceof Error) block(root, id, `error: ${jobs[i].seat}: ${r.message}`.slice(0, 300));
    if (!r.ok) block(root, id, `error: ${jobs[i].seat}: ${r.error ?? 'unknown'}`.slice(0, 300));
    if (r.output?.abstain) block(root, id, `abstain: ${r.output.abstain.question}`);
  }
  return results as SeatResult[];
}

/** company-os/domain/api-conventions.md for the seats that shape or check the API (architect, spec writer, reviewer). */
export const API_CONVENTIONS = 'domain/api-conventions.md';
function apiConventions(deps: OrchestratorDeps, repo: string): PackSection[] {
  return [{ title: 'API conventions (company-os/domain/api-conventions.md; cite rule IDs)', path: companyOsPath(home(deps), repo, API_CONVENTIONS) }];
}

/** One agreed council item. Council logs written before origin tagging hold plain strings. */
export interface AgreedItem { text: string; origin?: 'intent' | 'added'; costHint?: string }
export function normalizeAgreed(a: unknown): AgreedItem {
  if (typeof a === 'string') return { text: a };
  const o = (a ?? {}) as Record<string, unknown>;
  const origin = o.origin === 'intent' || o.origin === 'added' ? o.origin : undefined;
  return { text: String(o.text ?? ''), ...(origin ? { origin } : {}), ...(typeof o.costHint === 'string' && o.costHint ? { costHint: o.costHint } : {}) };
}

export const FROZEN_TESTS_TITLE = 'Existing frozen acceptance tests (must keep passing; to change one, say so in readiness gaps so the PM can authorize an audited amendment)';
export const FROZEN_MAX_FILES = 8;
export const FROZEN_MAX_LINES = 120;

/**
 * Existing acceptance tests in the target that this change will likely touch (deterministic):
 * route-set tests first, then tests importing a module named in the triage/council text, then tests
 * importing src/server.ts or src/db.ts. The change's own tests are excluded. Capped in files and lines.
 */
export function frozenTestSection(worktree: string, target: string, exclude: string[], hintText: string): PackSection[] {
  const relDir = [target, 'test', 'acceptance'].filter(Boolean).join('/');
  const dir = join(worktree, relDir);
  if (!existsSync(dir)) return [];
  const skip = new Set(exclude);
  const hint = hintText.toLowerCase();
  const ranked: { rel: string; tier: number; text: string }[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.acceptance.test.ts')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const rel = `${relDir}/${f}`;
    if (skip.has(rel)) continue;
    const text = readFileSync(join(dir, f), 'utf8');
    const imports = [...text.matchAll(/^\s*import\s+(?:[^;'"]*?from\s+)?['"]([^'"]+)['"]/gm)].map((m) => m[1]).filter((m) => m.startsWith('.'));
    const named = imports.some((m) => { const b = m.split('/').at(-1)!.replace(/\.[jt]s$/, '').toLowerCase(); return b.length > 2 && hint.includes(b); });
    const core = imports.some((m) => /(^|\/)src\/(server|db)\.ts$/.test(m));
    const routes = /listRoutes|\bCOVERED\b|route set/i.test(text);
    const tier = routes ? 0 : named ? 1 : core ? 2 : -1;
    if (tier >= 0) ranked.push({ rel, tier, text });
  }
  ranked.sort((a, b) => a.tier - b.tier);
  const picked = ranked.slice(0, FROZEN_MAX_FILES);
  if (!picked.length) return [];
  const body = picked.map((t) => {
    const lines = t.text.trimEnd().split('\n');
    const cut = lines.length > FROZEN_MAX_LINES ? `\n// …[${lines.length - FROZEN_MAX_LINES} more lines]` : '';
    return `#### ${t.rel}\n\`\`\`ts\n${lines.slice(0, FROZEN_MAX_LINES).join('\n').trimEnd()}${cut}\n\`\`\``;
  });
  const more = ranked.length > picked.length ? `\n\n(${ranked.length - picked.length} more relevant frozen tests not shown: ${ranked.slice(FROZEN_MAX_FILES).map((t) => t.rel).join(', ')})` : '';
  return [{ title: FROZEN_TESTS_TITLE, text: body.join('\n\n') + more }];
}

function intentPath(root: string, id: string): string {
  return wpath(root, id, loadChange(root, id).artifacts.intent ?? 'intent.md');
}

// ---------- intake ----------

async function intake(root: string, repo: string, id: string, deps: OrchestratorDeps): Promise<void> {
  const change = loadChange(root, id);
  const g1 = latestGate(root, id, 'G1');
  const pack = buildContextPack({
    home: home(deps), repo, intentPath: intentPath(root, id),
    context: [
      { title: 'Change', text: `target: ${change.target}\nprofile: ${change.profile.id}\nintent labels: ${change.labels.join(', ') || '(none)'}` },
      ...(g1?.decision === 'revise' ? [{ title: 'G1 revise notes (address these)', text: g1.notes ?? '' }] : []),
    ],
  });
  const model = modelFor(change.profile, 'triage', change.complexity);
  const [r] = await callSeats(root, id, [{
    seat: 'triage', schemaKey: 'triage', prompt: renderPrompt(home(deps), 'triage', pack), tools: TOOLS.none,
    permissionMode: 'default', cwd: repo, model,
  }], deps);
  putArtifact(root, id, 'triage', 'triage.json', r.output);
  const c = loadChange(root, id);
  saveChange(root, { ...c, labels: [...new Set([...c.labels, ...r.output.labels])], complexity: r.output.complexity });
  move(root, id, 'triage_done');
}

// ---------- planning (K0: no planner seat, always a single slice) ----------

async function planning(root: string, _repo: string, id: string): Promise<void> {
  putArtifact(root, id, 'plan', 'plan.md', '# Plan\n\nK0: planning has no seat yet; the change is treated as a single slice.\n');
  move(root, id, 'single_slice');
}

// ---------- council (doc 03 §5, K0 fast council) ----------

async function council(root: string, repo: string, id: string, deps: OrchestratorDeps): Promise<void> {
  const change = loadChange(root, id);
  const seats = [...new Set(change.profile.council.seats)];
  if (!seats.length) seats.push('pm');
  const problems = councilSeatProblems(home(deps), seats);
  if (problems.length) block(root, id, `error: council seats in profile '${change.profile.id}': ${problems.join('; ')}`.slice(0, 300));
  const job = (seat: string, prior: PackSection[]): SeatJob => ({
    seat, schemaKey: seat, tools: TOOLS.readonly, permissionMode: 'default', cwd: repo,
    model: modelFor(change.profile, seat, change.complexity),
    prompt: renderPrompt(home(deps), seat, buildContextPack({ home: home(deps), repo, intentPath: intentPath(root, id), prior,
      context: seat === 'architect' ? apiConventions(deps, repo) : [] })),
  });
  const triage = artifactSection(root, id, 'triage', 'Triage');
  const positions: Record<string, any> = {};
  const rounds: { round: number; positions: Record<string, any> }[] = [];

  const r1 = await callSeats(root, id, seats.map((s) => job(s, triage)), deps);
  seats.forEach((s, i) => (positions[s] = r1[i].output));
  rounds.push({ round: 1, positions: structuredClone(positions) });

  const synthesize = async (round: number) => {
    const prior: PackSection[] = [...triage, {
      title: `Council positions after round ${round}`, text: JSON.stringify(positions, null, 2),
    }, { title: 'Synthesis request', text: SYNTHESIS_REQUEST }];
    const pmModel = modelFor(change.profile, 'pm', change.complexity);
    const [s] = await callSeats(root, id, [{
      seat: 'pm', schemaKey: 'synthesis', tools: TOOLS.readonly, permissionMode: 'default', cwd: repo, model: pmModel,
      prompt: renderPrompt(home(deps), 'synthesis', buildContextPack({ home: home(deps), repo, intentPath: intentPath(root, id), prior })),
      meta: { purpose: 'synthesis', round },
    }], deps);
    return s.output as { agreed: AgreedItem[]; open: { id: string; question: string; options: { label: string; heldBy: string[]; argument: string }[] }[] };
  };

  let synthesis = await synthesize(1);
  const log = () => ({ changeId: id, seats, rounds, agreed: synthesis.agreed, open: synthesis.open, synthesis });
  putArtifact(root, id, 'council-log', 'council-log.json', log());

  const extra = loopSafe(loadChange(root, id).profile.council.maxRounds);
  for (let round = 2; round <= extra + 1 && synthesis.open.length; round++) {
    const holders = new Set(synthesis.open.flatMap((o) => o.options.flatMap((op) => op.heldBy)));
    const again = seats.filter((s) => (positions[s]?.objections?.length ?? 0) > 0 && (holders.size === 0 || holders.has(s)));
    if (!again.length) break;
    const prior: PackSection[] = [...triage,
      { title: 'Council log', path: wpath(root, id, 'council-log.json') },
      { title: `Round ${round}: open items to resolve`, text: JSON.stringify(synthesis.open, null, 2) }];
    const rs = await callSeats(root, id, again.map((s) => job(s, prior)), deps);
    again.forEach((s, i) => (positions[s] = rs[i].output));
    rounds.push({ round, positions: Object.fromEntries(again.map((s) => [s, positions[s]])) });
    synthesis = await synthesize(round);
    putArtifact(root, id, 'council-log', 'council-log.json', log());
    if (!synthesis.open.length && loadChange(root, id).profile.council.earlyStopOnConsensus) break;
  }
  const open = synthesis.open.length;
  move(root, id, open ? 'open_items' : 'consensus', { openItems: open, randomAudit: deps.randomAudit });
}
export const SYNTHESIS_REQUEST = [
  'You are synthesizing. Merge the positions into agreed[] and open[]. Each open item names its options and the seats that hold them.',
  "Each agreed item is {text, origin, costHint}. origin is 'intent' when the intent asks for it or it is needed to meet the intent's problem as written;",
  "otherwise origin is 'added' (scope the council grew: new tables, events, endpoints, audits, perf tests). Every 'added' item carries costHint,",
  "a short cost such as '+1 table, +3 tests'. Do not relabel added scope as intent; the PM trims added items at G2.",
].join(' ');
const loopSafe = (n: number) => Math.max(0, Math.min(Number(n) || 0, 3));

// ---------- spec ----------

export function ensureWorktree(root: string, repo: string, id: string): { path: string; baseRef: string; branch: string } {
  const c = loadChange(root, id);
  if (c.artifacts.worktree && existsSync(c.artifacts.worktree)) {
    return { path: c.artifacts.worktree, baseRef: c.artifacts.baseRef, branch: c.artifacts.branch };
  }
  const wt = createWorktree(repo, id);
  putArtifact(root, id, 'worktree-info', 'worktree.json', wt);
  const c2 = loadChange(root, id);
  saveChange(root, { ...c2, artifacts: { ...c2.artifacts, worktree: wt.path, baseRef: wt.baseRef, branch: wt.branch } });
  return wt;
}

function acceptancePath(c: ChangeState, changeName: string, i: number, n: number): string {
  const file = n === 1 ? `${changeName}.acceptance.test.ts` : `${changeName}.${i + 1}.acceptance.test.ts`;
  return [targetRoot(c), 'test', 'acceptance', file].filter(Boolean).join('/');
}

function runOpenspecValidate(cwd: string, name: string): { valid: boolean; issues: unknown[]; raw: string } {
  let raw = '';
  try {
    raw = execFileSync('openspec', ['validate', name, '--strict', '--json', '--no-interactive'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e: any) {
    raw = String(e.stdout ?? '') || String(e.stderr ?? e.message);
  }
  try {
    const j = JSON.parse(raw);
    const items: any[] = j.items ?? [];
    return { valid: items.length > 0 && items.every((x) => x.valid), issues: items.flatMap((x) => x.issues ?? []), raw };
  } catch {
    return { valid: false, issues: [clip(raw, 2000)], raw };
  }
}

/** Validation-contract hook (doc 14 §1, P16): acceptance checks must fail on the base code. Skipped if the module is absent. */
async function mustFailFirst(worktree: string, baseRef: string | undefined, testFiles: string[], deps: OrchestratorDeps):
  Promise<{ ran: boolean; pass: boolean; verdict?: string; result?: unknown; note?: string }> {
  const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'validation', 'contract.ts');
  if (!existsSync(file)) return { ran: false, pass: true, note: 'engine/validation/contract.ts absent: must-fail-first skipped' };
  try {
    const mod: any = await import(pathToFileURL(file).href);
    if (typeof mod.checkMustFailFirst !== 'function') return { ran: false, pass: true, note: 'checkMustFailFirst not exported: skipped' };
    // baseRef: run against the change's base commit, so a re-spec after a build still checks the pre-build code.
    const result = await mod.checkMustFailFirst({ worktree, testFiles, baseRef, timeoutMs: deps.gateTimeoutMs });
    return { ran: true, pass: !!result?.pass, verdict: result?.verdict, result };
  } catch (e) {
    return { ran: false, pass: false, verdict: 'error', note: `checkMustFailFirst failed: ${(e as Error).message}` };
  }
}

async function spec(root: string, repo: string, id: string, deps: OrchestratorDeps): Promise<void> {
  const wt = ensureWorktree(root, repo, id);
  const change = loadChange(root, id);
  const g2 = latestGate(root, id, 'G2');
  const g3 = latestGate(root, id, 'G3');
  const g4 = latestGate(root, id, 'G4');
  const prev = readArtifactJson(root, id, 'spec');
  const hint = [readArtifactJson(root, id, 'triage'), readArtifactJson(root, id, 'council-log')?.agreed, readArtifactJson(root, id, 'council-log')?.open]
    .map((x) => JSON.stringify(x ?? '')).join('\n');
  const ownTests = (prev?.acceptanceFiles ?? []) as string[];
  const frozen = frozenTestSection(wt.path, targetRoot(change), ownTests, hint);
  const prior: PackSection[] = [
    ...artifactSection(root, id, 'triage', 'Triage'),
    ...artifactSection(root, id, 'council-log', 'Council log'),
    ...(g2 ? [{ title: 'G2 decisions (binding)', text: JSON.stringify({ choices: g2.choices ?? {}, notes: g2.notes ?? '' }, null, 2) }] : []),
    ...(g3?.decision === 'revise' ? [{ title: 'G3 revise notes', text: g3.notes ?? '' }] : []),
    ...(g4?.decision === 'reject_to_spec' ? [{ title: 'G4 reject-to-spec notes', text: g4.notes ?? '' }] : []),
    ...artifactSection(root, id, 'spec-feedback', 'Previous readiness failure (close these gaps)'),
    ...artifactSection(root, id, 'pm-notes', 'PM notes (binding clarifications)'),
    ...frozen,
  ];
  const [r] = await callSeats(root, id, [{
    seat: 'spec-writer', schemaKey: 'spec-writer', tools: TOOLS.readonly, permissionMode: 'default', cwd: wt.path, timeoutMs: SPEC_TIMEOUT_MS,
    model: modelFor(change.profile, 'spec-writer', change.complexity),
    prompt: renderPrompt(home(deps), 'spec-writer', buildContextPack({ home: home(deps), repo, intentPath: intentPath(root, id), prior, context: apiConventions(deps, repo) })),
  }], deps);
  const out = r.output;
  const name = kebab(out.changeName);

  // Clear the previous loop's files so a renamed change or dropped check does not linger.
  if (prev?.changeName) rmSync(join(wt.path, 'openspec', 'changes', prev.changeName), { recursive: true, force: true });
  for (const f of prev?.acceptanceFiles ?? []) rmSync(join(wt.path, f), { force: true });

  const dir = join(wt.path, 'openspec', 'changes', name);
  mkdirSync(join(wt.path, 'openspec', 'specs'), { recursive: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'proposal.md'), out.proposal.endsWith('\n') ? out.proposal : out.proposal + '\n');
  writeFileSync(join(dir, 'design.md'), out.design.endsWith('\n') ? out.design : out.design + '\n');
  const specFiles: string[] = [];
  for (const s of out.specs) {
    const p = join(dir, 'specs', kebab(s.capability), 'spec.md');
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, s.delta.endsWith('\n') ? s.delta : s.delta + '\n');
    specFiles.push(p);
  }
  const tasks = ['## 1. Work orders', ...out.workOrders.map((w: any, i: number) =>
    `- [ ] 1.${i + 1} ${w.id}: ${w.title} (paths: ${w.allowedPaths.join(', ')})`)].join('\n') + '\n';
  writeFileSync(join(dir, 'tasks.md'), tasks);

  const acceptanceFiles: string[] = [];
  out.acceptanceChecks.forEach((a: any, i: number) => {
    const rel = acceptancePath(change, name, i, out.acceptanceChecks.length);
    const p = join(wt.path, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, `// Acceptance check (protected after G3, P10/P16). Scenario: ${a.scenario}\n// Requested path: ${a.testFile}\n${a.testCode}\n`);
    acceptanceFiles.push(rel);
  });

  const validation = runOpenspecValidate(wt.path, name);
  const contract = await mustFailFirst(wt.path, wt.baseRef, acceptanceFiles, deps);
  const apiCase = apiCaseGaps(out);   // deterministic `api.case` check (company-os/domain/api-conventions.md)
  // deterministic: deltas must apply to the base specs, or `openspec archive` fails after the merge
  const delta = out.specs.flatMap((sp: any) => deltaGaps(wt.path, kebab(sp.capability), sp.delta));
  apiCase.gaps.push(...delta);
  const readinessScore = validation.valid && contract.pass && !apiCase.gaps.length ? out.readiness.score : 0;
  const threshold = loadChange(root, id).profile.qos.readinessThreshold;
  const pass = readinessScore >= threshold;

  putArtifact(root, id, 'spec', 'spec.json', {
    changeName: name, worktree: wt.path, openspecDir: `openspec/changes/${name}`, specFiles: specFiles.map((p) => p.slice(wt.path.length + 1)),
    acceptanceFiles, workOrders: out.workOrders, readiness: out.readiness, readinessScore, threshold,
    validation: { valid: validation.valid, issues: validation.issues }, contract, apiCase: apiCase.gaps, output: out,
  });
  setArtifact(root, id, 'changeName', name);
  if (!pass) {
    putArtifact(root, id, 'spec-feedback', 'spec-feedback.json', {
      readinessScore, threshold, gaps: [...apiCase.gaps, ...out.readiness.gaps], apiCase: apiCase.gaps, validationIssues: validation.issues,
      contract: { verdict: contract.verdict, detail: (contract.result as any)?.detail ?? contract.note },
    });
  }
  move(root, id, pass ? 'readiness_pass' : 'readiness_fail', { readinessScore });
}

// ---------- build ----------

function specSections(root: string, id: string): PackSection[] {
  const s = readArtifactJson(root, id, 'spec');
  if (!s) return [];
  const d = join(s.worktree, s.openspecDir);
  return [
    { title: 'proposal.md', path: join(d, 'proposal.md') },
    ...s.specFiles.map((f: string) => ({ title: f, path: join(s.worktree, f) })),
    { title: 'design.md', path: join(d, 'design.md') },
    { title: 'tasks.md', path: join(d, 'tasks.md') },
    { title: 'Acceptance checks (protected: do not edit)', text: s.acceptanceFiles.join('\n') },
  ];
}

export function allowedPathsOf(root: string, id: string): string[] | undefined {
  const s = readArtifactJson(root, id, 'spec');
  const paths = [...new Set<string>((s?.workOrders ?? []).flatMap((w: any) => w.allowedPaths))];
  return paths.length ? paths : undefined;
}

async function build(root: string, repo: string, id: string, deps: OrchestratorDeps): Promise<void> {
  const wt = ensureWorktree(root, repo, id);
  const change = loadChange(root, id);
  const s = readArtifactJson(root, id, 'spec');
  if (!s) block(root, id, 'error: build without spec');
  const loop = change.loops.build;
  // Snapshot so the handoff is compared with what *this* loop changed (P17).
  const startRef = commitAll(wt.path, `factory: build loop ${loop} start (${id})`);
  const last = readArtifactJson(root, id, 'handoff');
  const done = new Set<string>((last?.handoff?.workOrders ?? []).filter((w: any) => w.status === 'done').map((w: any) => w.id));
  const vf = readArtifactJson(root, id, 'verify-feedback');
  const fixing = !!vf || change.loops.review > 0 || latestGate(root, id, 'G4')?.decision === 'reject_to_build';
  let pending = s.workOrders.filter((w: any) => !done.has(w.id));
  if (!pending.length || fixing) pending = s.workOrders.length ? s.workOrders : [{ id: 'WO-0', title: 'fix', allowedPaths: [], acceptance: [] }];
  const model = modelFor(change.profile, 'builder', change.complexity);
  const g4 = latestGate(root, id, 'G4');
  const results: any[] = [];
  for (const wo of pending) {
    const prior: PackSection[] = [
      ...specSections(root, id),
      ...(vf ? [{ title: `Previous verify failures (loop ${loop}; typed, fix these)`, path: wpath(root, id, loadChange(root, id).artifacts['verify-feedback']) }] : []),
      ...artifactSection(root, id, 'review-feedback', 'Blocking review findings to fix'),
      ...(g4?.decision === 'reject_to_build' ? [{ title: 'G4 reject-to-build notes', text: g4.notes ?? '' }] : []),
      ...artifactSection(root, id, 'pm-notes', 'PM notes (binding clarifications)'),
      ...amendmentSections(root, id),
      { title: 'Attempt', text: `build loop ${loop}; do not repeat a failed approach (P12)` },
    ];
    const woText = JSON.stringify({ ...wo, allowedPaths: wo.allowedPaths }, null, 2);
    const [r] = await callSeats(root, id, [{
      seat: 'builder', schemaKey: 'builder', tools: TOOLS.builder, permissionMode: 'acceptEdits', cwd: wt.path, model, timeoutMs: BUILDER_TIMEOUT_MS,
      prompt: renderPrompt(home(deps), 'builder', buildContextPack({ home: home(deps), repo, intentPath: intentPath(root, id), prior }), { workOrder: woText }),
      meta: { workOrder: wo.id, loop },
    }], deps);
    results.push({ workOrder: wo.id, output: r.output, model: r.model });
  }
  const merged = {
    loop, startRef, model,
    filesChanged: [...new Set(results.flatMap((x) => x.output.filesChanged))].sort(),
    summary: results.map((x) => `${x.workOrder}: ${x.output.summary}`).join('\n'),
    handoff: {
      workOrders: results.flatMap((x) => x.output.handoff.workOrders),
      commands: results.flatMap((x) => x.output.handoff.commands),
      discovered: results.flatMap((x) => x.output.handoff.discovered),
      assumptions: results.flatMap((x) => x.output.handoff.assumptions),
      procedure: results.every((x) => x.output.handoff.procedure === 'followed') ? 'followed' : 'deviated',
      deviations: results.flatMap((x) => x.output.handoff.deviations),
      uncheckable: results.flatMap((x) => x.output.handoff.uncheckable),
    },
    perWorkOrder: results,
  };
  putArtifact(root, id, 'handoff', `handoffs/build-${loop}.json`, merged);
  move(root, id, 'builder_done');
}

// ---------- verify (deterministic) ----------

export function hashFiles(base: string, files: string[]): Record<string, string> {
  return Object.fromEntries(files.map((f) => [f, existsSync(join(base, f)) ? sha256(readFileSync(join(base, f))) : 'missing']));
}

/** Typed failures for the builder: never the expected values of parity fixtures (P9). */
function typedFailures(g: GateRunResult) {
  return g.checks.filter((c) => !c.pass).map((c) => ({
    check: c.name, verdict: c.verdict ?? 'fail',
    ...(/parity/i.test(c.name) ? {} : { detail: clip(c.detail ?? '', 1500) }),
  }));
}

async function verify(root: string, _repo: string, id: string, deps: OrchestratorDeps): Promise<void> {
  const change = loadChange(root, id);
  const wtPath = change.artifacts.worktree;
  if (!wtPath || !existsSync(wtPath)) block(root, id, 'error: verify without worktree');
  const base = change.artifacts.specFreezeRef ?? change.artifacts.baseRef;
  const handoff = readArtifactJson(root, id, 'handoff');
  const g = await runGate({
    worktree: wtPath, baseRef: base, command: checkCommandFor(change, deps),
    protectedPaths: DEFAULT_PROTECTED, allowedPaths: allowedPathsOf(root, id), timeoutMs: deps.gateTimeoutMs,
    amendedPaths: amendedPathsOf(root, id).map((x) => x.path),
  });
  if (!g.blocking) {
    // P10 (K0): acceptance tests are locked by hash at G3 approve.
    const locked = readArtifactJson<Record<string, string>>(root, id, 'acceptance-hashes');
    if (locked) {
      const now = hashFiles(wtPath, Object.keys(locked));
      const changed = Object.keys(locked).filter((f) => locked[f] !== now[f]);
      g.checks.push(changed.length
        ? { name: 'acceptance-lock', pass: false, verdict: 'P10.locked-modified', detail: `locked acceptance tests changed:\n${changed.join('\n')}` }
        : { name: 'acceptance-lock', pass: true });
    }
    // P17: re-verify the handoff against what this loop actually changed.
    if (handoff) {
      const cmds: { exitCode: number }[] = handoff.handoff?.commands ?? [];
      const claimsPass = cmds.length > 0 && cmds.every((c) => c.exitCode === 0);
      const commandPass = g.checks.find((c) => c.name === 'command')?.pass ?? false;
      g.checks.push(verifyHandoff({ filesChanged: handoff.filesChanged, testsPass: claimsPass },
        { changedFiles: changedFiles(wtPath, handoff.startRef), commandPass }));
    }
    g.pass = g.checks.every((c) => c.pass);
  }
  putArtifact(root, id, 'gate-run', `gate-runs/${g.runId}.json`, { ...g, baseRef: base, loop: change.loops.build, ts: new Date().toISOString() });
  const extraLabels = kernelLabels(g.changedFiles);
  if (extraLabels.some((l) => !loadChange(root, id).labels.includes(l))) {
    const c = loadChange(root, id);
    saveChange(root, { ...c, labels: [...new Set([...c.labels, ...extraLabels])] });
  }
  if (g.blocking) block(root, id, 'secret-scan');   // P6: no retry
  if (g.pass) {
    const c = loadChange(root, id);
    if (c.artifacts['verify-feedback']) {
      const { ['verify-feedback']: _old, ...rest } = c.artifacts;
      saveChange(root, { ...c, artifacts: rest });
    }
    move(root, id, 'checks_pass');
    return;
  }
  putArtifact(root, id, 'verify-feedback', `verify-feedback-${change.loops.build}.json`, { runId: g.runId, failures: typedFailures(g) });
  move(root, id, 'checks_fail');
}

// ---------- review ----------

async function review(root: string, repo: string, id: string, deps: OrchestratorDeps): Promise<void> {
  const change = loadChange(root, id);
  const wtPath = change.artifacts.worktree;
  const base = change.artifacts.specFreezeRef ?? change.artifacts.baseRef;
  const builderModel = readArtifactJson(root, id, 'handoff')?.model ?? modelFor(change.profile, 'builder', change.complexity);
  const model = reviewerModel(change.profile, builderModel);
  const diff = diffText(wtPath, base);
  const prior: PackSection[] = [
    ...specSections(root, id),
    ...artifactSection(root, id, 'gate-run', 'Latest gate run'),
    ...artifactSection(root, id, 'pm-notes', 'PM notes (binding clarifications)'),
    ...amendmentSections(root, id).map((x) => ({ ...x, title: `${x.title}. Check that each amended file's diff does exactly what its reason allows and nothing else; anything more is blocking.` })),
    { title: 'Diff vs spec freeze', text: clip(diff, 60_000) },
  ];
  const s = readArtifactJson(root, id, 'spec');
  const [r] = await callSeats(root, id, [{
    seat: 'reviewer', schemaKey: 'reviewer', tools: TOOLS.readonly, permissionMode: 'default', cwd: wtPath, model,
    prompt: renderPrompt(home(deps), 'reviewer', buildContextPack({ home: home(deps), repo, intentPath: intentPath(root, id), prior, context: apiConventions(deps, repo) }),
      { workOrder: JSON.stringify(s?.workOrders ?? [], null, 2) }),
    meta: { builderModel, reviewerModel: model, p8: model === builderModel ? 'seat-lineage' : 'model+seat' },
  }], deps);
  const blocking = r.output.verdict === 'blocking' || r.output.findings.some((f: any) => f.severity === 'blocking');
  putArtifact(root, id, 'review', `reviews/review-${change.loops.review}.json`, { ...r.output, builderModel, reviewerModel: model, blocking });
  if (blocking) {
    putArtifact(root, id, 'review-feedback', `reviews/feedback-${change.loops.review}.json`, r.output.findings.filter((f: any) => f.severity === 'blocking'));
    move(root, id, 'review_blocking');
  } else {
    move(root, id, 'review_pass');
  }
}

// ---------- retro / released / learn (K0 minimal) ----------

function gateRuns(root: string, id: string): any[] {
  const dir = wpath(root, id, 'gate-runs');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(join(dir, f))) : [];
}

async function retro(root: string, _repo: string, id: string): Promise<void> {
  const c = loadChange(root, id);
  const triage = readArtifactJson(root, id, 'triage');
  const runs = gateRuns(root, id);
  const md = [
    `# Retro: ${c.title} (${id})`, '',
    '## Loops', `spec ${c.loops.spec} · build ${c.loops.build} · review ${c.loops.review}`, '',
    '## Cost', `spent $${c.budget.spentUsd.toFixed(4)} of $${c.profile.budget.maxUsd} (ceiling $${c.budget.hardCeilingUsd}); forecast expected $${triage?.forecastUsd?.expected ?? '?'}, max $${triage?.forecastUsd?.max ?? '?'}`, '',
    '## Gate runs', ...runs.map((g) => `- ${g.runId}: ${g.pass ? 'pass' : 'fail'} (${g.checks.filter((x: any) => !x.pass).map((x: any) => x.name).join(', ') || 'all checks pass'})`), '',
    '## Tuning proposals', 'K0: no retro seat; proposals are written by hand.', '',
  ].join('\n');
  putArtifact(root, id, 'retro', 'retro.md', md);
  move(root, id, 'retro_done');
}

async function released(root: string, _repo: string, id: string): Promise<void> {
  move(root, id, 'window_elapsed');
}

async function learn(root: string, _repo: string, id: string): Promise<void> {
  putArtifact(root, id, 'learn', 'learn.md', '# Learn\n\nK0: no learn seat; G5 decides on the evidence available.\n');
  move(root, id, 'metrics_read');
}

export const HANDLERS: Partial<Record<State, (root: string, repo: string, id: string, deps: OrchestratorDeps) => Promise<void>>> = {
  intake, planning, council, spec, build, verify, review, retro, released, learn,
};

// ---------- advance ----------

export interface AdvanceResult { state: State; blockedReason?: string; steps: { from: State; to: State }[]; summary: string }

export async function advance(root: string, repo: string, id: string, deps: OrchestratorDeps = {}): Promise<AdvanceResult> {
  const steps: { from: State; to: State }[] = [];
  for (let guard = 0; guard < 200; guard++) {
    const before = loadChange(root, id).state;
    const h = HANDLERS[before];
    if (!h) break;                                     // gate, blocked, done, rejected, draft
    deps.log?.(`${id}: ${before}`);
    try {
      await h(root, repo, id, deps);
    } catch (e) {
      if (!(e instanceof Stopped)) {
        const now = loadChange(root, id).state;
        if (now === before && HANDLERS[now]) {
          try { block(root, id, `error: ${(e as Error).message}`.slice(0, 300)); } catch (s) { if (!(s instanceof Stopped)) throw s; }
        } else throw e;
      }
    }
    const after = loadChange(root, id).state;
    steps.push({ from: before, to: after });
    if (after === before && before !== 'spec' && before !== 'build') break;   // spec→spec is a legal loop
  }
  if ((GATE_STATES as readonly string[]).includes(loadChange(root, id).state)) await twinsAtGate(root, repo, id, deps);
  const c = loadChange(root, id);
  const waiting = (GATE_STATES as readonly string[]).includes(c.state) ? ` (waiting for ${gateLabel(c.state.slice(0, 2) as GateId)})` : '';
  const summary = `${id}: ${c.state}${c.blockedReason ? ` [${c.blockedReason}]` : ''}${waiting} · loops s${c.loops.spec}/b${c.loops.build}/r${c.loops.review} · $${c.budget.spentUsd.toFixed(4)}/${c.budget.hardCeilingUsd}`;
  return { state: c.state, blockedReason: c.blockedReason, steps, summary };
}

/** P28: advisory twin suggestions for the gate the change waits at. Never throws, never blocks. */
export async function twinsAtGate(root: string, repo: string, id: string, deps: OrchestratorDeps = {}): Promise<void> {
  const names = ['triage', 'council-log', 'spec', 'spec-feedback', 'pm-notes', 'gate-run', 'review'];
  const prior = names.flatMap((n) => artifactSection(root, id, n, n));
  try {
    await suggestTwins(root, id, { home: home(deps), repo, executor: deps.executor, log: deps.log, intentPath: intentPath(root, id), prior, seatTimeoutMs: deps.seatTimeoutMs });
  } catch (e) {
    deps.log?.(`  twins skipped: ${(e as Error).message}`);
  }
}

// ---------- gates and their side effects ----------

/** Records a human decision (engine.recordGate) and runs its side effects. */
export async function decideGate(root: string, repo: string, id: string, decision: GateDecision, deps: OrchestratorDeps = {}): Promise<EngineResult> {
  if (decision.gate === 'G2' && decision.decision === 'decided') {
    const open = readArtifactJson(root, id, 'council-log')?.open ?? [];
    const missing = open.filter((o: any) => !decision.choices?.[o.id]).map((o: any) => o.id);
    if (missing.length && !decision.notes?.trim()) {
      throw new Error(`G2: every open item needs a choice (missing: ${missing.join(', ')}) or a custom decision in --notes`);
    }
  }
  const r = recordGate(root, id, decision, { randomAudit: deps.randomAudit });
  if (r.ok) {
    try { scoreTwins(root, id, decision); } catch { /* advisory only */ }
    try {
      await onGateDecided(root, repo, id, decision, deps);
    } catch (e) {
      const t = transition(root, id, 'block', { actor: ENGINE, reason: `error: ${decision.gate} ${decision.decision} side effect: ${(e as Error).message}`.slice(0, 300) });
      return t.ok ? t : r;
    }
  }
  return { ...r, change: loadChange(root, id) };
}

export async function onGateDecided(root: string, repo: string, id: string, d: GateDecision, deps: OrchestratorDeps = {}): Promise<void> {
  if (d.gate === 'G1' && d.decision === 'approve') resnapshotProfile(root, id, deps);
  if (d.gate === 'G3' && d.decision === 'approve') freezeSpec(root, id);
  if (d.gate === 'G4' && d.decision === 'accept') acceptChange(root, repo, id, d, deps);
}

function resnapshotProfile(root: string, id: string, deps: OrchestratorDeps): void {
  const c = loadChange(root, id);
  const meta = readArtifactJson(root, id, 'intent-meta') ?? {};
  let profile = c.profile;
  try { profile = resolveProfile(home(deps), meta.profile ?? c.profile.id, meta.overrides ?? {}); } catch { /* custom profile: keep snapshot */ }
  if (meta.k0LearnDisabled) profile = { ...profile, learn: { ...profile.learn, enabled: false } };
  // An audited budget raise (P14 waiver) made before G1 must survive the re-snapshot.
  const raised = readAudit(root, id).filter((x) => x.type === 'waiver' && x.data.kind === 'budget-raise').map((x) => Number(x.data.toUsd) || 0);
  const maxRaised = raised.length ? Math.max(...raised) : 0;
  if (maxRaised > profile.budget.maxUsd) profile = { ...profile, budget: { ...profile.budget, maxUsd: maxRaised } };
  saveChange(root, { ...c, profile, budget: { ...c.budget, hardCeilingUsd: hardCeiling(profile.budget.maxUsd) } });
  putArtifact(root, id, 'profile-g1', 'profile-g1.json', profile);
}

/** G3 approve: commit the spec + validation contract and lock acceptance tests by hash (P10, P16). */
function freezeSpec(root: string, id: string): void {
  const c = loadChange(root, id);
  const s = readArtifactJson(root, id, 'spec');
  const wt = c.artifacts.worktree;
  if (!wt || !s) throw new Error('G3: no spec/worktree to freeze');
  const ref = commitAll(wt, `factory: spec freeze ${s.changeName} (${id})`);
  setArtifact(root, id, 'specFreezeRef', ref);
  putArtifact(root, id, 'acceptance-hashes', 'acceptance-hashes.json', hashFiles(wt, s.acceptanceFiles));
}

function acceptChange(root: string, repo: string, id: string, d: GateDecision, deps: OrchestratorDeps): void {
  const c = loadChange(root, id);
  const wt = c.artifacts.worktree;
  const name = c.artifacts.changeName;
  if (!wt || !name) throw new Error('G4: no worktree or change name');
  commitAll(wt, `factory: ${id} ${c.title}`);
  git(repo, ['merge', '--no-ff', '-m', `Merge change/${id}: ${c.title} (G4 accepted by ${d.approver})`, c.artifacts.branch ?? `change/${id}`]);
  const merge = git(repo, ['rev-parse', 'HEAD']).trim();
  mkdirSync(join(repo, 'openspec', 'specs'), { recursive: true });
  execFileSync('openspec', ['archive', name, '--yes'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(repo, ['add', '-A', '--', 'openspec']);
  git(repo, ['commit', '-m', `openspec: archive ${name} (${id})`]);
  const archiveCommit = git(repo, ['rev-parse', 'HEAD']).trim();
  const c2 = loadChange(root, id);
  saveChange(root, { ...c2, artifacts: { ...c2.artifacts, mergeCommit: merge, archiveCommit } });
  writeDecisionRecord(root, id, d, deps);
  removeWorktree(repo, id);
}

function writeDecisionRecord(root: string, id: string, d: GateDecision, deps: OrchestratorDeps): void {
  const c = loadChange(root, id);
  const log = readArtifactJson(root, id, 'council-log');
  const g2 = latestGate(root, id, 'G2');
  const s = readArtifactJson(root, id, 'spec');
  const intent = existsSync(intentPath(root, id)) ? readFileSync(intentPath(root, id), 'utf8') : '';
  const problem = intent.match(/## Problem\n([\s\S]*?)(\n## |$)/)?.[1]?.trim() ?? c.title;
  const alternatives = (log?.open ?? []).flatMap((o: any) => o.options
    .filter((op: any) => g2?.choices?.[o.id] !== op.label)
    .map((op: any) => `| ${o.id}: ${op.label} | not chosen at G2 | ${op.heldBy.join(', ')} |`));
  const md = [
    '---', 'type: decision', `status: accepted`, `owner: ${d.approver}`, `change: ${id}`, '---',
    `# ${c.title}`, '',
    '## Context', problem, '',
    '## Decision', `${s?.output?.proposal?.split('\n').find((l: string) => l.trim() && !l.startsWith('#')) ?? ''}`,
    ...(log?.agreed ?? []).map(normalizeAgreed).map((a: AgreedItem) => `- agreed${a.origin === 'added' ? ' (added by council)' : ''}: ${a.text}`),
    ...Object.entries(g2?.choices ?? {}).map(([k, v]) => `- G2 ${k}: ${v}`), '',
    '## Alternatives considered', '| Option | Why rejected | Held by |', '|---|---|---|', ...alternatives, '',
    '## Consequences', `Merged as ${c.artifacts.mergeCommit}. Spent $${c.budget.spentUsd.toFixed(4)}. Loops s${c.loops.spec}/b${c.loops.build}/r${c.loops.review}.`, '',
    '## Links', `intent: ${c.artifacts.intent} · council log: ${c.artifacts['council-log'] ?? '-'} · spec: openspec/changes/archive/*-${c.artifacts.changeName} · acceptance: ${(s?.acceptanceFiles ?? []).join(', ')}`, '',
  ].join('\n');
  const tpl = join(home(deps), 'templates', 'decision-record.md');
  if (existsSync(tpl)) {
    const chk = checkArtifact(tpl, md);
    if (!chk.ok) throw new Error(`decision record misses sections: ${chk.missingSections.join(', ')}`);
  }
  putArtifact(root, id, 'decision-record', 'decision-record.md', md);
}
