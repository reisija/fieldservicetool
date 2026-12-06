// Digital twins (P28): at each gate, predict what each gate owner would decide, from their own past
// decisions. Advisory only: a twin never records a decision, and a twin failure never blocks a change.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GATE_NAMES } from '../types.ts';
import type { ChangeState, GateDecision, GateId, SeatResult } from '../types.ts';
import { debitCall } from '../engine.ts';
import { appendAudit, appendTelemetry, loadChange, readAudit, readJson, workDir } from '../store/store.ts';
import { thresholdUsd } from '../budget/ledger.ts';
import { runSeat, TOOLS } from '../runner/runner.ts';
import { SEAT_SCHEMAS } from '../../seats/schemas.ts';
import { buildContextPack, companyOsPath, renderPrompt } from './context.ts';
import type { PackSection } from './context.ts';

export interface Person {
  id: string; name: string; aliases?: string[]; title: string; role: string; synthetic: boolean; reportsTo: string | null;
  owns: { gates: GateId[]; labels?: string[]; targets?: string[] };
  twin: { consent: boolean };
}
export interface PastDecision { changeId: string; title: string; labels: string[]; gate: GateId; decision: string; notes?: string; choices?: Record<string, string>; ts: string }
export interface TwinEntry {
  personId: string; name: string; synthetic: boolean;
  status: 'suggested' | 'no-history' | 'no-consent' | 'skipped';
  historyCount: number; reason?: string;
  prediction?: { predictedDecision: string; choices: { item: string; option: string }[]; rationale: string; confidence: number; basedOn: string[]; caveats: string[] };
  usd?: number; model?: string; traceId?: string;
}
export interface TwinFile { gate: GateId; occurrence: number; ts: string; entries: TwinEntry[] }

export const ALLOWED: Record<GateId, string[]> = {
  G1: ['approve', 'revise', 'reject'], G2: ['decided'], G3: ['approve', 'revise'],
  G4: ['accept', 'reject_to_build', 'reject_to_spec'], G5: ['decided'],
};

export function loadPeople(home: string, repo?: string): Person[] {
  const p = companyOsPath(home, repo, 'org/people.json');
  return existsSync(p) ? (readJson<{ people: Person[] }>(p).people ?? []) : [];
}

/** Advisory routing: owns the gate AND (owns the target OR owns one of the change's labels). */
export function gateOwners(people: Person[], change: Pick<ChangeState, 'target' | 'labels'>, gate: GateId): Person[] {
  return people.filter((p) => p.owns.gates.includes(gate)
    && ((p.owns.targets ?? []).includes(change.target) || (p.owns.labels ?? []).some((l) => change.labels.includes(l))));
}

const names = (p: Person) => [p.name, ...(p.aliases ?? [])].map((n) => n.trim().toLowerCase());
export const isPerson = (p: Person, approver: string) => names(p).includes(approver.trim().toLowerCase());

/** Every recorded gate decision by this person, across all changes under <root>/work, oldest first. */
export function personHistory(root: string, person: Person): PastDecision[] {
  const work = join(root, 'work');
  if (!existsSync(work)) return [];
  const out: PastDecision[] = [];
  for (const cid of readdirSync(work)) {
    const gdir = join(work, cid, 'gates');
    if (!existsSync(gdir)) continue;
    let c: ChangeState | undefined;
    try { c = loadChange(root, cid); } catch { continue; }
    for (const f of readdirSync(gdir).filter((f) => f.endsWith('.json'))) {
      const d = readJson<GateDecision>(join(gdir, f));
      if (!isPerson(person, d.approver)) continue;
      out.push({ changeId: cid, title: c.title, labels: c.labels, gate: d.gate, decision: d.decision, notes: d.notes, choices: d.choices, ts: d.ts });
    }
  }
  return out.sort((a, b) => a.ts.localeCompare(b.ts));
}

function personNotes(root: string, person: Person): { changeId: string; ts: string; text: string }[] {
  const work = join(root, 'work');
  if (!existsSync(work)) return [];
  return readdirSync(work).flatMap((cid) => {
    const p = join(work, cid, 'pm-notes.json');
    if (!existsSync(p)) return [];
    return readJson<{ by: string; ts: string; text: string }[]>(p).filter((n) => isPerson(person, n.by)).map((n) => ({ changeId: cid, ts: n.ts, text: n.text }));
  });
}

/** How many times this change has entered the gate's state (1-based); keys twins/<gate>-<n>.json. */
function occurrence(root: string, id: string, state: string): number {
  return readAudit(root, id).filter((a) => a.type === 'transition' && a.data.to === state).length;
}

const twinPath = (root: string, id: string, gate: GateId, n: number) => join(workDir(root, id), 'twins', `${gate}-${n}.json`);

export function latestTwins(root: string, id: string, gate: GateId): TwinFile | undefined {
  const dir = join(workDir(root, id), 'twins');
  if (!existsSync(dir)) return undefined;
  const ns = readdirSync(dir).map((f) => f.match(new RegExp(`^${gate}-(\\d+)\\.json$`))).filter((m): m is RegExpMatchArray => !!m).map((m) => Number(m[1]));
  return ns.length ? readJson<TwinFile>(twinPath(root, id, gate, Math.max(...ns))) : undefined;
}

export interface TwinDeps { home: string; repo?: string; executor?: import('../types.ts').Executor; log?: (s: string) => void; intentPath: string; prior: PackSection[]; seatTimeoutMs?: number; people?: Person[] }

/** Called when a change waits at a gate. Writes twins/<gate>-<n>.json once per gate visit. */
export async function suggestTwins(root: string, id: string, deps: TwinDeps): Promise<TwinFile | undefined> {
  const change = loadChange(root, id);
  if (change.profile.twins?.enabled === false) return undefined;
  const gate = change.state.slice(0, 2) as GateId;
  if (!(gate in ALLOWED) || !change.state.startsWith('G')) return undefined;
  const n = occurrence(root, id, change.state);
  const path = twinPath(root, id, gate, n);
  if (existsSync(path)) return readJson<TwinFile>(path);

  const owners = gateOwners(deps.people ?? loadPeople(deps.home, deps.repo), change, gate);
  const entries: TwinEntry[] = [];
  const toCall: { p: Person; history: PastDecision[] }[] = [];
  for (const p of owners) {
    const history = personHistory(root, p);
    const base = { personId: p.id, name: p.name, synthetic: p.synthetic, historyCount: history.length };
    if (!p.twin.consent) entries.push({ ...base, status: 'no-consent' });
    else if (history.length === 0) entries.push({ ...base, status: 'no-history' });
    else toCall.push({ p, history });
  }

  // Never let an advisory call push the change into a budget block: stay under the pause threshold.
  const per = change.profile.budget.perCallMaxUsd;
  const room = Math.min(thresholdUsd(change.profile), change.profile.budget.maxUsd) - change.budget.spentUsd;
  const affordable = Math.max(0, Math.floor(room / per));
  const results = await Promise.all(toCall.slice(0, affordable).map(async ({ p, history }) => {
    const notes = personNotes(root, p);
    const histText = history.slice(-30).map((h) => `- ${h.changeId} "${h.title}" [${h.labels.join(',') || '-'}] ${h.gate} ${GATE_NAMES[h.gate]}: ${h.decision}`
      + (h.choices ? ` choices=${JSON.stringify(h.choices)}` : '') + (h.notes ? ` notes="${h.notes}"` : '')).join('\n')
      + (notes.length ? `\n\nPM notes they wrote:\n${notes.slice(-10).map((x) => `- ${x.changeId}: "${x.text}"`).join('\n')}` : '');
    const pack = buildContextPack({ home: deps.home, repo: deps.repo, intentPath: deps.intentPath, prior: deps.prior });
    const prompt = renderPrompt(deps.home, 'twin', pack, {
      person: `${p.name} (${p.title}; role ${p.role}; ${p.synthetic ? 'synthetic person' : 'real person'})`,
      gate: `${gate} ${GATE_NAMES[gate]}`, allowedDecisions: ALLOWED[gate].join(', '), history: histText,
    });
    try {
      const r: SeatResult = await runSeat({
        changeId: id, seat: 'twin', model: change.profile.models.seatOverrides.twin ?? change.profile.models.tiers.medium,
        allowedModels: change.profile.models.allowlist, prompt, schema: SEAT_SCHEMAS.twin, perCallMaxUsd: per,
        tools: TOOLS.none ?? [], permissionMode: 'default', cwd: root, timeoutMs: deps.seatTimeoutMs,
      }, { executor: deps.executor, traceDir: join(workDir(root, id), 'traces') });
      return { p, history, r };
    } catch (e) { return { p, history, err: (e as Error).message }; }
  }));
  for (const x of results) {
    const base = { personId: x.p.id, name: x.p.name, synthetic: x.p.synthetic, historyCount: x.history.length };
    if ('err' in x) { entries.push({ ...base, status: 'skipped', reason: `error: ${x.err}`.slice(0, 200) }); continue; }
    const r = x.r!;
    debitCall(root, id, r.usd, { seat: 'twin', model: r.model, traceId: r.traceId, person: x.p.id });
    deps.log?.(`  twin:${x.p.id} (${r.model}) $${r.usd.toFixed(4)}${r.ok ? '' : ` error: ${r.error}`}`);
    if (!r.ok || r.output?.abstain) entries.push({ ...base, status: 'skipped', reason: r.ok ? `abstained: ${r.output.abstain.question}` : `error: ${r.error}` });
    else entries.push({ ...base, status: 'suggested', prediction: r.output, usd: r.usd, model: r.model, traceId: r.traceId });
  }
  for (const { p, history } of toCall.slice(affordable)) {
    entries.push({ personId: p.id, name: p.name, synthetic: p.synthetic, historyCount: history.length, status: 'skipped', reason: 'budget: twin call would cross the pause threshold' });
  }

  const file: TwinFile = { gate, occurrence: n, ts: new Date().toISOString(), entries };
  const { putArtifact } = await import('./stages.ts');
  putArtifact(root, id, `twins-${gate}`, `twins/${gate}-${n}.json`, file);
  const summary = entries.map((e) => ({ person: e.personId, status: e.status, predicted: e.prediction?.predictedDecision, confidence: e.prediction?.confidence }));
  appendAudit(root, id, { type: 'twin.suggested', actor: { kind: 'engine' }, data: { gate, occurrence: n, entries: summary } });
  appendTelemetry(root, id, { name: 'twin.suggested', props: { gate, occurrence: n, entries: summary } }, loadChange(root, id));
  return file;
}

/** After a human decides: score each twin's prediction (DiagMtrc28 input). Never changes the decision. */
export function scoreTwins(root: string, id: string, d: GateDecision): void {
  const t = latestTwins(root, id, d.gate);
  if (!t) return;
  for (const e of t.entries) {
    if (e.status !== 'suggested' || !e.prediction) continue;
    const decisionMatched = e.prediction.predictedDecision === d.decision;
    const items = e.prediction.choices ?? [];
    const choiceMatches = items.filter((c) => d.choices?.[c.item] !== undefined && d.choices[c.item] === c.option).length;
    appendTelemetry(root, id, { name: 'twin.agreement', actor: `human:${d.approver}`, props: {
      gate: d.gate, person: e.personId, approver: d.approver, predicted: e.prediction.predictedDecision, actual: d.decision,
      matched: decisionMatched, confidence: e.prediction.confidence,
      ...(items.length ? { choicesMatched: choiceMatches, choicesPredicted: items.length } : {}),
    } }, loadChange(root, id));
  }
}

/** Lines for the gate brief. */
export function twinBriefLines(t: TwinFile | undefined, owners: Person[]): string[] {
  const lines: string[] = [];
  if (owners.length) lines.push(`owners: ${owners.map((p) => `${p.name}${p.synthetic ? ' (synthetic)' : ''}`).join(', ')} (advisory; any human may decide in K0)`);
  if (!t) return lines;
  for (const e of t.entries) {
    if (e.status === 'suggested' && e.prediction) {
      const pr = e.prediction;
      lines.push(`twin: we think ${e.name}'s twin would say ${pr.predictedDecision}${pr.choices.length ? ` (${pr.choices.map((c) => `${c.item}=${c.option}`).join(', ')})` : ''}, confidence ${pr.confidence.toFixed(2)}, from ${e.historyCount} past decision(s)`);
      lines.push(`      why: ${pr.rationale}`);
      if (pr.caveats.length) lines.push(`      check yourself: ${pr.caveats.join('; ')}`);
    } else if (e.status === 'no-history') lines.push(`twin: ${e.name}: no history yet`);
    else if (e.status === 'no-consent') lines.push(`twin: ${e.name}: no twin (no consent)`);
    else lines.push(`twin: ${e.name}: skipped (${e.reason})`);
  }
  lines.push('twins advise, never decide (P28): you make the call.');
  return lines;
}
