import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadChange, readAudit, readJson, verifyAuditChain, workDir } from '../store/store.ts';
import type { Profile } from '../types.ts';
import { advance, decideGate } from './stages.ts';
import { makeFakeExecutor } from './fake.ts';
import { modelFor, reviewerModel } from './models.ts';
import { assertNotLegacy, buildContextPack, OracleLeakError } from './context.ts';
import { FACTORY_HOME } from './stages.ts';
import { baseScript, builderOut, decision, driveToG4, git, makeSandbox } from './helpers.test-util.ts';

const ID = 'T1-tenancy';
const gateRuns = (root: string) => {
  const d = join(workDir(root, ID), 'gate-runs');
  return existsSync(d) ? readdirSync(d).sort().map((f) => readJson<any>(join(d, f))) : [];
};

test('(a) e2e happy path: draft → … → G4 accept → done', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript());
    const deps = { executor: fake.executor, randomAudit: () => 0.99 };
    const r = await driveToG4(sb, deps);
    assert.equal(r.state, 'G4_acceptance', r.summary);
    const c = loadChange(sb.root, ID);
    assert.ok(c.labels.includes('tenancy'));
    assert.equal(c.complexity, 'medium');
    // tenancy forces G2 (P2) even on consensus
    assert.ok(existsSync(join(workDir(sb.root, ID), 'gates', 'G2.json')));
    assert.ok(existsSync(join(workDir(sb.root, ID), 'council-log.json')));
    const spec = readJson<any>(join(workDir(sb.root, ID), 'spec.json'));
    assert.equal(spec.validation.valid, true);
    assert.deepEqual(spec.acceptanceFiles, ['demo-app/test/acceptance/add-tenant-isolation.acceptance.test.ts']);
    assert.ok(existsSync(join(workDir(sb.root, ID), 'acceptance-hashes.json')));
    const runs = gateRuns(sb.root);
    assert.equal(runs.length, 1);
    assert.equal(runs[0].pass, true, JSON.stringify(runs[0].checks));

    const g4 = await decideGate(sb.root, sb.repo, ID, decision('G4', 'accept'), deps);
    assert.equal(g4.ok, true);
    assert.equal(g4.change.state, 'retro', g4.change.blockedReason);
    const done = await advance(sb.root, sb.repo, ID, deps);
    assert.equal(done.state, 'done', done.summary);

    const final = loadChange(sb.root, ID);
    assert.equal(verifyAuditChain(sb.root, ID).ok, true);
    // merge commit with two parents on the repo's branch
    const parents = git(sb.repo, 'rev-list', '--parents', '-n', '1', final.artifacts.mergeCommit).trim().split(' ');
    assert.equal(parents.length, 3);
    assert.ok(existsSync(join(sb.repo, 'demo-app/src/feature.js')));
    // openspec change archived
    assert.equal(existsSync(join(sb.repo, 'openspec/changes/add-tenant-isolation')), false);
    assert.ok(readdirSync(join(sb.repo, 'openspec/changes/archive')).some((d) => d.endsWith('-add-tenant-isolation')));
    assert.ok(existsSync(join(sb.repo, 'openspec/specs/tenancy/spec.md')));
    // decision record + retro, worktree removed
    const dr = readFileSync(join(workDir(sb.root, ID), 'decision-record.md'), 'utf8');
    for (const h of ['Context', 'Decision', 'Alternatives considered', 'Consequences', 'Links']) assert.match(dr, new RegExp(`^## ${h}$`, 'm'));
    assert.ok(existsSync(join(workDir(sb.root, ID), 'retro.md')));
    assert.equal(existsSync(join(sb.repo, '.worktrees', ID)), false);
    // ledger = sum of fake costs (triage .01 + 3×.02 + synth .03 + spec .05 + builder .1 + reviewer .04)
    assert.equal(final.budget.spentUsd, 0.29);
    const debits = readAudit(sb.root, ID).filter((a) => a.type === 'budget.debit').reduce((s, a) => s + (a.data.usd as number), 0);
    assert.equal(Math.round(debits * 1e6) / 1e6, 0.29);
    // only the engine/humans transitioned (P1)
    assert.ok(readAudit(sb.root, ID).filter((a) => a.type === 'transition').every((a) => a.actor.kind !== 'agent'));
    assert.equal(fake.calls.filter((c) => c.seat === 'builder').length, 1);
  } finally { sb.cleanup(); }
});

test('(b) verify fails every time → blocked loop-cap:build', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript({ builder: () => ({ usd: 0.01, output: builderOut([]) }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'blocked');
    assert.equal(r.blockedReason, 'loop-cap:build');
    const c = loadChange(sb.root, ID);
    assert.equal(c.loops.build, c.profile.qos.loopCaps.build);
    assert.equal(fake.calls.filter((x) => x.seat === 'builder').length, c.profile.qos.loopCaps.build + 1);
    // later builder prompts carry typed failures
    const last = fake.calls.filter((x) => x.seat === 'builder').at(-1)!;
    assert.match(last.prompt, /Previous verify failures/);
    assert.match(last.prompt, /"check": "command"/);
    assert.ok(readAudit(sb.root, ID).some((a) => a.type === 'loop.capped'));
  } finally { sb.cleanup(); }
});

test('(c) builder touching demo-app/legacy/ fails protected-paths', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript({
      builder: (c) => {
        mkdirSync(join(c.cwd, 'demo-app/src'), { recursive: true });
        writeFileSync(join(c.cwd, 'demo-app/src/feature.js'), 'export const f = 1;\n');
        writeFileSync(join(c.cwd, 'demo-app/legacy/oracle.txt'), 'tampered\n');
        return { output: builderOut(['demo-app/legacy/oracle.txt', 'demo-app/src/feature.js']) };
      },
    }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'blocked');
    const first = gateRuns(sb.root)[0];
    assert.equal(first.pass, false);
    const prot = first.checks.find((x: any) => x.name === 'protected-paths');
    assert.equal(prot.pass, false);
    assert.match(prot.detail, /demo-app\/legacy\/oracle\.txt/);
    // P9: the context pack refuses legacy paths
    assert.throws(() => assertNotLegacy(join(sb.repo, 'demo-app/legacy/oracle.txt')), OracleLeakError);
    assert.throws(() => buildContextPack({ home: FACTORY_HOME, repo: sb.repo, intentPath: sb.intent,
      prior: [{ title: 'x', path: join(sb.repo, 'demo-app/legacy/oracle.txt') }] }), OracleLeakError);
  } finally { sb.cleanup(); }
});

test('(c2) builder editing a locked acceptance test fails verify (P10)', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript({
      builder: (c) => {
        mkdirSync(join(c.cwd, 'demo-app/src'), { recursive: true });
        writeFileSync(join(c.cwd, 'demo-app/src/feature.js'), 'export const f = 1;\n');
        const t = 'demo-app/test/acceptance/add-tenant-isolation.acceptance.test.ts';
        writeFileSync(join(c.cwd, t), '// gutted\n');
        return { output: builderOut([t, 'demo-app/src/feature.js']) };
      },
    }));
    await driveToG4(sb, { executor: fake.executor });
    const first = gateRuns(sb.root)[0];
    assert.equal(first.checks.find((x: any) => x.name === 'acceptance-lock').pass, false);
    assert.equal(first.checks.find((x: any) => x.name === 'protected-paths').pass, false);
  } finally { sb.cleanup(); }
});

test('(d) abstain → blocked with the question', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript({
      triage: () => ({ output: { labels: [], complexity: 'medium', summary: 's', forecastUsd: { expected: 0, max: 0 },
        abstain: { reason: 'tier rules unclear', question: 'Do franchisor users see sibling brands?' } } }),
    }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'blocked');
    assert.equal(r.blockedReason, 'abstain: Do franchisor users see sibling brands?');
    assert.equal(loadChange(sb.root, ID).previousState, 'intake');
  } finally { sb.cleanup(); }
});

test('(e) P8: reviewer runs as a separate seat, both models and the P8 basis are audited', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript());
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'G4_acceptance');
    const b = fake.calls.find((x) => x.seat === 'builder')!;
    const rv = fake.calls.find((x) => x.seat === 'reviewer')!;
    assert.notEqual(b.seat, rv.seat);
    const basis = b.model === rv.model ? 'seat-lineage' : 'model+seat';
    const debit = readAudit(sb.root, ID).find((a) => a.type === 'budget.debit' && a.data.seat === 'reviewer')!;
    assert.equal(debit.data.builderModel, b.model);
    assert.equal(debit.data.reviewerModel, rv.model);
    assert.equal(debit.data.p8, basis);
  } finally { sb.cleanup(); }
});

test('(f) budget: fake costs exceed the ceiling → blocked', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript({ pm: () => ({ usd: 1.5 }), architect: () => ({ usd: 1.5 }), skeptic: () => ({ usd: 1.5 }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'blocked');
    assert.match(r.blockedReason!, /^budget/);
    const c = loadChange(sb.root, ID);
    assert.equal(c.previousState, 'council');
    assert.ok(c.budget.spentUsd > c.budget.hardCeilingUsd);
    assert.equal(fake.calls.filter((x) => x.seat === 'synthesis').length, 0);
  } finally { sb.cleanup(); }
});

test('(f2) budget pre-check: cannot afford the next call → blocked budget', async () => {
  const sb = makeSandbox();
  try {
    // spend 2.9 of 3.00 at triage; council needs 3 × perCallMax 0.5
    const fake = makeFakeExecutor(baseScript({ triage: () => ({ usd: 2.0, output: { labels: [], complexity: 'medium', summary: 's', forecastUsd: { expected: 1, max: 2 } } }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'blocked');
    assert.match(r.blockedReason!, /^budget: projected/);
    assert.equal(fake.calls.filter((x) => x.seat === 'pm').length, 0);
  } finally { sb.cleanup(); }
});

test('seat error → blocked error:…', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript({ triage: () => ({ exitCode: 1, stderr: 'boom' }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.state, 'blocked');
    assert.match(r.blockedReason!, /^error: triage/);
  } finally { sb.cleanup(); }
});

test('readiness fails when openspec validate fails', async () => {
  const sb = makeSandbox();
  try {
    const bad = { ...(baseScript()['spec-writer'] as any)().output, specs: [{ capability: 'tenancy', delta: '# not a delta' }] };
    const fake = makeFakeExecutor(baseScript({ 'spec-writer': () => ({ output: bad }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.blockedReason, 'loop-cap:spec');
    const fb = readJson<any>(join(workDir(sb.root, ID), 'spec-feedback.json'));
    assert.equal(fb.readinessScore, 0);
    assert.ok(fb.validationIssues.length > 0);
    assert.match(fake.calls.filter((c) => c.seat === 'spec-writer').at(-1)!.prompt, /Previous readiness failure/);
  } finally { sb.cleanup(); }
});

test('vacuous acceptance check (passes before build) fails readiness (P16)', async () => {
  const sb = makeSandbox();
  try {
    const base = (baseScript()['spec-writer'] as any)().output;
    const vac = { ...base, acceptanceChecks: [{ scenario: 'x', testFile: 'x.test.ts', testCode: "import test from 'node:test';\ntest('always', () => {});\n" }] };
    const fake = makeFakeExecutor(baseScript({ 'spec-writer': () => ({ output: vac }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.blockedReason, 'loop-cap:spec');
    const spec = readJson<any>(join(workDir(sb.root, ID), 'spec.json'));
    assert.equal(spec.validation.valid, true);
    assert.equal(spec.contract.verdict, 'vacuous');
    assert.equal(spec.readinessScore, 0);
  } finally { sb.cleanup(); }
});

test('council: open items → G2; rounds 2.. re-invoke only objecting seats', async () => {
  const sb = makeSandbox({ profile: 'standard', labels: [] });
  try {
    let synth = 0;
    const obj = { position: 'p', concerns: [], proposals: [], objections: [{ id: 'O1', text: 'x', options: ['a', 'b'] }], confidence: 0.5 };
    const fake = makeFakeExecutor(baseScript({
      triage: () => ({ output: { labels: [], complexity: 'medium', summary: 's', forecastUsd: { expected: 1, max: 2 } } }),
      architect: () => ({ output: obj }),
      synthesis: () => ({ output: { agreed: [], open: synth++ < 5 ? [{ id: 'O1', question: 'q?', options: [{ label: 'a', heldBy: ['architect'], argument: 'z' }, { label: 'b', heldBy: ['pm'], argument: 'y' }] }] : [] } }),
    }));
    const { newChange } = await import('./intent.ts');
    const { transition } = await import('../engine.ts');
    newChange(sb.root, FACTORY_HOME, sb.intent);
    transition(sb.root, ID, 'submit', { actor: { kind: 'engine' } });
    await advance(sb.root, sb.repo, ID, { executor: fake.executor });
    await decideGate(sb.root, sb.repo, ID, decision('G1', 'approve'), { executor: fake.executor });
    const r = await advance(sb.root, sb.repo, ID, { executor: fake.executor });
    assert.equal(r.state, 'G2_tradeoffs');
    // standard: maxRounds 1 → one moderated round, only the architect objected
    assert.equal(fake.calls.filter((c) => c.seat === 'architect').length, 2);
    assert.equal(fake.calls.filter((c) => c.seat === 'pm').length, 1);
    await assert.rejects(decideGate(sb.root, sb.repo, ID, decision('G2', 'decided'), {}), /every open item/);
    const g2 = await decideGate(sb.root, sb.repo, ID, decision('G2', 'decided', { choices: { O1: 'a' } }), {});
    assert.equal(g2.change.state, 'spec');
  } finally { sb.cleanup(); }
});

test('models: modelFor and reviewerModel', () => {
  const p = { models: { tiers: { low: 'haiku', medium: 'sonnet', high: 'opus', critical: 'opus' }, seatOverrides: { triage: 'haiku' }, allowlist: ['haiku', 'sonnet', 'opus'] } } as unknown as Profile;
  assert.equal(modelFor(p, 'triage'), 'haiku');
  assert.equal(modelFor(p, 'builder'), 'sonnet');
  assert.equal(modelFor(p, 'builder', 'high'), 'opus');
  assert.equal(reviewerModel(p, 'sonnet'), 'opus');
  assert.equal(reviewerModel(p, 'opus'), 'sonnet');
  const bad = { models: { ...p.models, tiers: { ...p.models.tiers, medium: 'fable' } } } as unknown as Profile;
  assert.throws(() => modelFor(bad, 'builder'), /allowlist/);
  const solo = { models: { ...p.models, allowlist: ['sonnet'] } } as unknown as Profile;
  assert.equal(reviewerModel(solo, 'sonnet'), 'sonnet', 'single-model allowlist: P8 rests on seat lineage');
});

test('intent overrides: JSON-style and bare inline-map keys both resolve', async () => {
  const { parseOverrides } = await import('./intent.ts');
  assert.deepEqual(parseOverrides({ '"budget"': { '"maxUsd"': 10 } }), { budget: { maxUsd: 10 } });
  assert.deepEqual(parseOverrides({ budget: { maxUsd: 10 } }), { budget: { maxUsd: 10 } });
  assert.deepEqual(parseOverrides('{"budget":{"maxUsd":10}}'), { budget: { maxUsd: 10 } });
});

test('budget projection uses 2x the actual average call cost, capped at perCallMaxUsd', async () => {
  const { projectedCallUsd } = await import('./stages.ts');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { createChange, appendAudit } = await import('../store/store.ts');
  const { resolveProfile } = await import('../profiles/resolve.ts');
  const root = mkdtempSync(join(tmpdir(), 'its-proj-'));
  try {
    createChange(root, { id: 'p1', title: 't', target: 'demo-app', profile: resolveProfile(process.cwd(), 'thorough'), labels: [] });
    assert.equal(projectedCallUsd(root, 'p1', 3), 3, 'no history: assume the cap');
    for (const usd of [0.2, 0.4]) appendAudit(root, 'p1', { type: 'budget.debit', actor: { kind: 'engine' }, data: { usd } });
    assert.ok(Math.abs(projectedCallUsd(root, 'p1', 3) - 0.6) < 1e-9);
    appendAudit(root, 'p1', { type: 'budget.debit', actor: { kind: 'engine' }, data: { usd: 9 } });
    assert.equal(projectedCallUsd(root, 'p1', 3), 3, 'capped');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

async function runCouncil(profile: string, script = baseScript(), home?: string) {
  const sb = makeSandbox({ profile, labels: [] });
  const fake = makeFakeExecutor(script);
  const deps = { executor: fake.executor, ...(home ? { home } : {}) };
  const { newChange } = await import('./intent.ts');
  const { transition } = await import('../engine.ts');
  newChange(sb.root, FACTORY_HOME, sb.intent);
  transition(sb.root, ID, 'submit', { actor: { kind: 'engine' } });
  await advance(sb.root, sb.repo, ID, deps);
  await decideGate(sb.root, sb.repo, ID, decision('G1', 'approve'), deps);
  const r = await advance(sb.root, sb.repo, ID, deps);
  return { sb, fake, r };
}
const COUNCIL = ['pm', 'architect', 'skeptic', 'ux', 'analytics', 'nfr', 'money', 'privacy', 'security'];
const councilCalls = (calls: { seat: string }[]) => calls.filter((c) => COUNCIL.includes(c.seat)).map((c) => c.seat).sort();

for (const [profile, seats] of [
  ['fast', ['architect', 'pm', 'skeptic']],
  ['standard', ['analytics', 'architect', 'nfr', 'pm', 'skeptic', 'ux']],
  ['thorough', ['analytics', 'architect', 'money', 'nfr', 'pm', 'skeptic', 'ux']],
] as const) {
  test(`council: ${profile} runs all ${seats.length} profile seats in round 1, none dropped`, async () => {
    const { sb, fake, r } = await runCouncil(profile, baseScript({ triage: () => ({ output: { labels: [], complexity: 'medium', summary: 's', forecastUsd: { expected: 1, max: 2 } } }) }));
    try {
      assert.notEqual(r.state, 'blocked', r.blockedReason);
      assert.deepEqual(councilCalls(fake.calls), [...seats]);
      const log = readJson<any>(join(workDir(sb.root, ID), 'council-log.json'));
      assert.deepEqual([...log.seats].sort(), [...seats]);
      assert.deepEqual(Object.keys(log.rounds[0].positions).sort(), [...seats]);
      const debits = readAudit(sb.root, ID).filter((a) => a.type === 'budget.debit' && seats.includes(a.data.seat) && a.data.purpose !== 'synthesis');
      assert.equal(debits.length, seats.length);
    } finally { sb.cleanup(); }
  });
}

test('council: a profile seat without a prompt blocks loudly, before any council call', async () => {
  const { mkdtempSync, cpSync, rmSync, readFileSync: rf, writeFileSync: wf } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const home = mkdtempSync(join(tmpdir(), 'orch-home-'));
  try {
    for (const d of ['seats', 'templates', 'profiles', 'company-os']) cpSync(join(FACTORY_HOME, d), join(home, d), { recursive: true });
    const p = JSON.parse(rf(join(home, 'profiles/standard.json'), 'utf8'));
    p.council.seats = [...p.council.seats, 'legal'];
    wf(join(home, 'profiles/standard.json'), JSON.stringify(p));
    const sb = makeSandbox({ profile: 'standard', labels: [] });
    try {
      const fake = makeFakeExecutor(baseScript());
      const deps = { executor: fake.executor, home };
      const { newChange } = await import('./intent.ts');
      const { transition } = await import('../engine.ts');
      newChange(sb.root, home, sb.intent);
      transition(sb.root, ID, 'submit', { actor: { kind: 'engine' } });
      await advance(sb.root, sb.repo, ID, deps);
      await decideGate(sb.root, sb.repo, ID, decision('G1', 'approve'), deps);
      const r = await advance(sb.root, sb.repo, ID, deps);
      assert.equal(r.state, 'blocked');
      assert.match(r.blockedReason!, /^error: council seats in profile 'standard': 'legal' has no prompt \(seats\/legal\.md\)/);
      assert.equal(loadChange(sb.root, ID).previousState, 'council');
      assert.deepEqual(councilCalls(fake.calls), []);
    } finally { sb.cleanup(); }
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('councilSeatProblems: non-council seats and bad names are refused', async () => {
  const { councilSeatProblems } = await import('./stages.ts');
  assert.deepEqual(councilSeatProblems(FACTORY_HOME, ['pm', 'ux', 'analytics', 'nfr', 'money', 'privacy', 'security']), []);
  assert.match(councilSeatProblems(FACTORY_HOME, ['builder'])[0], /not a council seat/);
  assert.match(councilSeatProblems(FACTORY_HOME, ['../pm'])[0], /not a valid seat name/);
  assert.match(councilSeatProblems(FACTORY_HOME, ['legal'])[0], /no prompt/);
});

test('fake executor detects every council seat by its prompt heading', async () => {
  const { detectSeat, FAKE_COUNCIL_SEATS } = await import('./fake.ts');
  const { council } = await import('../../seats/schemas.ts');
  const args = ['--json-schema', JSON.stringify(council)];
  for (const s of FAKE_COUNCIL_SEATS) {
    const prompt = `# Constitution\nx\n\n---\n\n${readFileSync(join(FACTORY_HOME, 'seats', `${s}.md`), 'utf8')}`;
    assert.equal(detectSeat(args, prompt), s);
  }
});
