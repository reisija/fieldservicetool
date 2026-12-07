// Factory CLI (K0, doc 18 §1): `node engine/cli.ts <cmd>` or `npm run factory -- <cmd>`.
// root = cwd (factory home, where work/ lives); repo = --repo or cwd (the git repo changes land in).
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { GATE_STATES, gateLabel, parseGate } from './types.ts';
import type { GateDecision, GateId } from './types.ts';
import { authorizeAmendment, raiseBudget, raiseLoopCap, transition } from './engine.ts';
import { appendTelemetry, loadChange, readJson, verifyAuditChain, workDir } from './store/store.ts';
import { newChange } from './orchestrator/intent.ts';
import { addPmNote, advance, decideGate, normalizeAgreed, respec, syncWithMain, twinsAtGate, FACTORY_HOME, git, isGitRepo, latestGate } from './orchestrator/stages.ts';
import type { OrchestratorDeps } from './orchestrator/stages.ts';
import { gateOwners, latestTwins, loadPeople, twinBriefLines } from './orchestrator/twins.ts';
import { makeFakeExecutor } from './orchestrator/fake.ts';

const USAGE = `factory <command>

  new <intent.md> [--id <id>] [--by <name>]   create a change in draft (id = file stem unless --id)
  submit <id> --by <name>                 draft -> intake
  run <id> [--dry-run [--keep]] [--repo <path>]
                                          advance through agent stages until a gate, blocked, or done
  gate <id> <G1..G4 or name: framing, trade-offs, spec-freeze, acceptance> <decision> --by <name> [--notes "..."] [--choice item=option ...]
        decisions: approve revise reject accept reject_to_build reject_to_spec decided
  status [id]                             table of changes
  resume <id> --by <name> [--notes "..."] blocked -> previous state (notes go to the next seats as PM notes)
  budget <id> --max <usd> --by <name> --reason "..."   raise the budget (P14: reason required, audited)
  note <id> --by <name> --notes "..."     add a binding PM note for later seats
  loops <id> --kind build|spec|review --to <n> --by <name> --reason "..."   allow more loops after a cap (audited)
  amend <id> --path <file> --by <name> --reason "..."   authorize this change to amend one protected acceptance test (audited waiver)
  respec <id> --by <name> --reason "..."  send a blocked build/verify/review change back to spec (resets build work; G3 again)
  sync <id> --by <name> [--keep-conflicts]   merge main into the change's frozen base and replay its work (audited)
  twins <id>                              (re)show twin suggestions for the gate the change waits at (P28: advice only)
  verify-audit <id>                       check the audit hash chain`;

interface Args { _: string[]; flags: Record<string, string | boolean>; choices: Record<string, string> }

export function parseArgs(argv: string[]): Args {
  const out: Args = { _: [], flags: {}, choices: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const key = a.slice(2);
    if (key === 'dry-run' || key === 'keep' || key === 'keep-conflicts') { out.flags[key] = true; continue; }
    const v = argv[++i];
    if (v === undefined) throw new Error(`--${key} needs a value`);
    if (key === 'choice') {
      const eq = v.indexOf('=');
      if (eq < 1) throw new Error(`--choice must be item=option, got '${v}'`);
      out.choices[v.slice(0, eq)] = v.slice(eq + 1);
    } else out.flags[key] = v;
  }
  return out;
}

const needBy = (a: Args): string => {
  const by = a.flags.by;
  if (typeof by !== 'string' || !by.trim()) throw new Error('--by <name> is required');
  return by.trim();
};

function readArt(root: string, id: string, name: string): any {
  const rel = loadChange(root, id).artifacts[name];
  const p = rel && join(workDir(root, id), rel);
  return p && existsSync(p) ? (p.endsWith('.json') ? readJson(p) : readFileSync(p, 'utf8')) : undefined;
}

/** What the human must look at first, per gate (doc 04 §3). */
export function gateBrief(root: string, id: string, gate: GateId): string {
  const c = loadChange(root, id);
  const lines: string[] = [`== ${gateLabel(gate)} for ${id}: ${c.title} (${c.state}) ==`];
  if (gate === 'G1') {
    const t = readArt(root, id, 'triage');
    lines.push(`triage: ${t?.summary ?? '(none)'}`, `labels: ${c.labels.join(', ') || '(none)'} · complexity: ${c.complexity ?? '?'} · profile: ${c.profile.id}`,
      `forecast: expected $${t?.forecastUsd?.expected ?? '?'}, max $${t?.forecastUsd?.max ?? '?'} · budget $${c.profile.budget.maxUsd} (ceiling $${c.budget.hardCeilingUsd})`);
  } else if (gate === 'G2') {
    const log = readArt(root, id, 'council-log');
    const agreed = (log?.agreed ?? []).map(normalizeAgreed);
    const group = (title: string, items: typeof agreed) => (items.length ? [title, ...items.map((a) => `  - ${a.text}${a.costHint ? ` (${a.costHint})` : ''}`)] : []);
    if (!agreed.length) lines.push('agreed: (none)');
    lines.push(...group('In the intent:', agreed.filter((a) => a.origin === 'intent')),
      ...group('Added by council (trim with --notes if unwanted):', agreed.filter((a) => a.origin === 'added')),
      ...group('Agreed (origin not recorded):', agreed.filter((a) => !a.origin)));
    for (const o of log?.open ?? []) {
      lines.push(`open ${o.id}: ${o.question}`);
      for (const op of o.options) lines.push(`   --choice ${o.id}=${JSON.stringify(op.label)}  (held by ${op.heldBy.join(', ')}): ${op.argument}`);
    }
  } else if (gate === 'G3') {
    const s = readArt(root, id, 'spec');
    const risks: string[] = [...(s?.readiness?.contractRisks ?? []), ...(s?.apiCase ?? [])];
    const gaps: string[] = s?.readiness?.gaps ?? [];
    lines.push(`readiness: ${s?.readinessScore ?? '?'} (threshold ${s?.threshold ?? '?'})`,
      'Contract risks (check first):', ...(risks.length ? risks.map((x) => `  - ${x}`) : ['  (none listed)']),
      'Gaps:', ...(gaps.length ? gaps.map((x) => `  - ${x}`) : ['  (none)']),
      `spec: ${c.artifacts.worktree}/${s?.openspecDir}/{proposal.md, design.md, tasks.md}`,
      ...(s?.specFiles ?? []).map((f: string) => `delta: ${c.artifacts.worktree}/${f}`),
      ...(s?.acceptanceFiles ?? []).map((f: string) => `acceptance check: ${c.artifacts.worktree}/${f}`));
  } else if (gate === 'G4') {
    const g = readArt(root, id, 'gate-run');
    const r = readArt(root, id, 'review');
    const t = readArt(root, id, 'triage');
    lines.push(`gate run ${g?.runId ?? '?'}: ${g?.pass ? 'PASS' : 'FAIL'} · ${(g?.checks ?? []).map((x: any) => `${x.name}=${x.pass ? 'ok' : 'FAIL'}`).join(' ')}`,
      `changed files: ${(g?.changedFiles ?? []).join(', ')}`,
      `review (${r?.reviewerModel ?? '?'} vs builder ${r?.builderModel ?? '?'}): ${r?.verdict ?? '?'}`,
      ...(r?.findings ?? []).map((f: any) => `   [${f.severity}] ${f.file}${f.line ? `:${f.line}` : ''} ${f.issue}`),
      `cost: $${c.budget.spentUsd.toFixed(4)} vs forecast $${t?.forecastUsd?.expected ?? '?'} (max $${t?.forecastUsd?.max ?? '?'})`);
  }
  lines.push(...twinBriefLines(latestTwins(root, id, gate), gateOwners(loadPeople(FACTORY_HOME, root), c, gate)));
  return lines.join('\n');
}

function statusTable(root: string, only?: string): string {
  const dir = join(root, 'work');
  const ids = only ? [only] : existsSync(dir) ? readdirSync(dir).filter((d) => existsSync(join(dir, d, 'state.json'))).sort() : [];
  const rows = [['id', 'state', 'loops s/b/r', 'spent/ceiling', 'blockedReason']];
  for (const id of ids) {
    const c = loadChange(root, id);
    rows.push([id, c.state, `${c.loops.spec}/${c.loops.build}/${c.loops.review}`, `$${c.budget.spentUsd.toFixed(2)}/$${c.budget.hardCeilingUsd}`, c.blockedReason ?? '']);
  }
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  return rows.map((r) => r.map((v, i) => v.padEnd(w[i])).join('  ').trimEnd()).join('\n');
}

/** --dry-run: isolated copy (temp factory root + local clone of the repo), canned $0 seat outputs. */
function dryRunSandbox(root: string, repo: string, id: string): { root: string; repo: string } {
  if (loadChange(root, id).artifacts.worktree) {
    throw new Error('--dry-run is only supported before spec creates a worktree (it would touch the real worktree)');
  }
  const tmp = mkdtempSync(join(tmpdir(), `factory-dry-${id}-`));
  cpSync(workDir(root, id), join(tmp, 'work', id), { recursive: true });
  for (const d of ['seats', 'templates', 'profiles', 'company-os']) {
    if (existsSync(join(FACTORY_HOME, d))) symlinkSync(join(FACTORY_HOME, d), join(tmp, d));
  }
  const clone = join(tmp, 'repo');
  git(tmp, ['clone', '--quiet', '--local', repo, clone]);
  return { root: tmp, repo: clone };
}

export async function main(argv: string[], io: { log: (s: string) => void; cwd?: string } = { log: console.log }): Promise<number> {
  const a = parseArgs(argv);
  const [cmd, id, ...rest] = a._;
  const root = resolve(io.cwd ?? process.cwd());
  const repo = resolve(root, typeof a.flags.repo === 'string' ? a.flags.repo : '.');
  const deps: OrchestratorDeps = { home: FACTORY_HOME, log: io.log };

  switch (cmd) {
    case 'new': {
      if (!id) throw new Error('usage: new <intent.md>');
      const r = newChange(root, FACTORY_HOME, resolve(root, id), { actor: typeof a.flags.by === 'string' ? { kind: 'human', name: a.flags.by } : undefined, ...(typeof a.flags.id === 'string' ? { id: a.flags.id } : {}) });
      r.warnings.forEach((w) => io.log(`note: ${w}`));
      io.log(`created ${r.change.id} (${r.change.target}, profile ${r.change.profile.id}, labels ${r.change.labels.join(',') || '-'}) in draft`);
      return 0;
    }
    case 'submit': {
      if (!id) throw new Error('usage: submit <id> --by <name>');
      const by = needBy(a);
      // The state machine only lets humans act at gates, so the engine applies submit on the human's behalf.
      const r = transition(root, id, 'submit', { actor: { kind: 'engine' } });
      if (!r.ok) { io.log(`refused: ${r.violations.map((v) => `${v.rule}: ${v.message}`).join('; ')}`); return 1; }
      appendTelemetry(root, id, { name: 'change.submitted', actor: `human:${by}`, props: { by } }, r.change);
      io.log(`${id}: draft -> intake (submitted by ${by})`);
      return 0;
    }
    case 'run': {
      if (!id) throw new Error('usage: run <id> [--dry-run]');
      if (!isGitRepo(repo)) { io.log(`refused: ${repo} is not a git repository (use --repo <git root>)`); return 2; }
      let r0 = root, rp = repo;
      if (a.flags['dry-run']) {
        ({ root: r0, repo: rp } = dryRunSandbox(root, repo, id));
        deps.executor = makeFakeExecutor().executor;
        io.log(`dry run in ${r0} (canned outputs, $0; the real change is untouched)`);
      }
      try {
        const r = await advance(r0, rp, id, deps);
        io.log(r.summary);
        if ((GATE_STATES as readonly string[]).includes(r.state)) io.log('\n' + gateBrief(r0, id, r.state.slice(0, 2) as GateId));
        return r.state === 'blocked' ? 3 : 0;
      } finally {
        if (a.flags['dry-run'] && !a.flags.keep) rmSync(dirname(rp), { recursive: true, force: true });
        else if (a.flags['dry-run']) io.log(`dry-run sandbox kept at ${r0}`);
      }
    }
    case 'gate': {
      const [gateArg, decision] = rest;
      if (!id || !gateArg || !decision) throw new Error('usage: gate <id> <G1..G4 | framing|trade-offs|spec-freeze|acceptance> <decision> --by <name>');
      const gate = parseGate(gateArg);
      if (!gate) throw new Error(`unknown gate '${gateArg}' (use G1..G5 or framing, trade-offs, spec-freeze, acceptance, outcome)`);
      const by = needBy(a);
      io.log(gateBrief(root, id, gate as GateId));
      const d: GateDecision = {
        gate: gate as GateId, decision: decision as GateDecision['decision'], approver: by,
        ...(typeof a.flags.notes === 'string' ? { notes: a.flags.notes } : {}),
        ...(Object.keys(a.choices).length ? { choices: a.choices } : {}),
        ts: new Date().toISOString(),
      };
      const r = await decideGate(root, repo, id, d, deps);
      if (!r.ok) { io.log(`refused: ${r.violations.map((v) => `${v.rule}: ${v.message}`).join('; ')}`); return 1; }
      const c = loadChange(root, id);
      io.log(`${id}: ${gateLabel(gate)} ${decision} by ${by} -> ${c.state}${c.blockedReason ? ` [${c.blockedReason}]` : ''}`);
      if (latestGate(root, id, gate)) io.log(`recorded in work/${id}/gates/`);
      return 0;
    }
    case 'status': {
      io.log(statusTable(root, id));
      return 0;
    }
    case 'resume': {
      if (!id) throw new Error('usage: resume <id> --by <name>');
      const by = needBy(a);
      const r = transition(root, id, 'resume', { actor: { kind: 'human', name: by } });
      if (!r.ok) { io.log(`refused: ${r.violations.map((v) => `${v.rule}: ${v.message}`).join('; ')}`); return 1; }
      if (typeof a.flags.notes === 'string' && a.flags.notes.trim()) addPmNote(root, id, by, a.flags.notes);
      io.log(`${id}: blocked -> ${r.change.state} (resumed by ${by})`);
      return 0;
    }
    case 'budget': {
      if (!id) throw new Error('usage: budget <id> --max <usd> --by <name> --reason "..."');
      const by = needBy(a);
      const c = raiseBudget(root, id, { maxUsd: Number(a.flags.max), by, reason: typeof a.flags.reason === 'string' ? a.flags.reason : '' });
      io.log(`${id}: budget $${c.profile.budget.maxUsd} (ceiling $${c.budget.hardCeilingUsd}), spent $${c.budget.spentUsd.toFixed(2)}; raised by ${by}`);
      return 0;
    }
    case 'note': {
      if (!id || typeof a.flags.notes !== 'string' || !a.flags.notes.trim()) throw new Error('usage: note <id> --by <name> --notes "..."');
      addPmNote(root, id, needBy(a), a.flags.notes);
      io.log(`${id}: PM note recorded in work/${id}/pm-notes.json`);
      return 0;
    }
    case 'loops': {
      if (!id || typeof a.flags.kind !== 'string') throw new Error('usage: loops <id> --kind build|spec|review --to <n> --by <name> --reason "..."');
      const by = needBy(a);
      const c = raiseLoopCap(root, id, { kind: a.flags.kind as 'spec' | 'build' | 'review', to: Number(a.flags.to), by, reason: typeof a.flags.reason === 'string' ? a.flags.reason : '' });
      io.log(`${id}: ${a.flags.kind} loop cap now ${c.profile.qos.loopCaps[a.flags.kind as 'build']} (used ${c.loops[a.flags.kind as 'build']}); raised by ${by}`);
      return 0;
    }
    case 'amend': {
      if (!id || typeof a.flags.path !== 'string') throw new Error('usage: amend <id> --path <file> --by <name> --reason "..."');
      const by = needBy(a);
      authorizeAmendment(root, id, { path: a.flags.path, by, reason: typeof a.flags.reason === 'string' ? a.flags.reason : '' });
      io.log(`${id}: amendment of ${a.flags.path} authorized by ${by} (audited waiver; honoured only by this change's gate runs)`);
      return 0;
    }
    case 'respec': {
      if (!id) throw new Error('usage: respec <id> --by <name> --reason "..."');
      const by = needBy(a);
      const r = respec(root, id, by, typeof a.flags.reason === 'string' ? a.flags.reason : '');
      if (!r.ok) { io.log(`refused: ${r.violations.map((v) => `${v.rule}: ${v.message}`).join('; ')}`); return 1; }
      io.log(`${id}: blocked -> spec (by ${by}); build work discarded, spec freeze must be approved again`);
      return 0;
    }
    case 'sync': {
      if (!id) throw new Error('usage: sync <id> --by <name>');
      const r = syncWithMain(root, repo, id, needBy(a), 'main', !!a.flags['keep-conflicts']);
      io.log(`${id}: synced with main; frozen base ${r.from.slice(0, 7)} -> ${r.to.slice(0, 7)}${r.conflicts.length ? `; conflicts left for the builder: ${r.conflicts.join(', ')}` : ' (diff and locked tests unchanged)'}`);
      return 0;
    }
    case 'twins': {
      if (!id) throw new Error('usage: twins <id>');
      const c = loadChange(root, id);
      if (!(GATE_STATES as readonly string[]).includes(c.state)) { io.log(`${id} is not at a gate (${c.state})`); return 1; }
      await twinsAtGate(root, repo, id, deps);
      io.log(gateBrief(root, id, c.state.slice(0, 2) as GateId));
      return 0;
    }
    case 'verify-audit': {
      if (!id) throw new Error('usage: verify-audit <id>');
      const v = verifyAuditChain(root, id);
      io.log(v.ok ? `${id}: audit chain OK` : `${id}: audit chain BROKEN at line ${v.brokenAt}`);
      return v.ok ? 0 : 1;
    }
    default:
      io.log(USAGE);
      return cmd ? 1 : 0;
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('engine/cli.ts')) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(`error: ${(e as Error).message}`); process.exit(1); });
}
