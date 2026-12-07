// Spec-time guards and gate briefs: API conventions in seat packs, the api-case readiness check,
// frozen tests in the spec pack, the G2 scope guard and the structured G3 brief. Fake executor only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadChange, readJson, workDir } from '../store/store.ts';
import { gateBrief } from '../cli.ts';
import { makeFakeExecutor } from './fake.ts';
import { newChange } from './intent.ts';
import { transition } from '../engine.ts';
import { advance, decideGate, FACTORY_HOME, FROZEN_MAX_FILES, FROZEN_TESTS_TITLE, frozenTestSection, normalizeAgreed, putArtifact } from './stages.ts';
import type { FakeScript } from './fake.ts';
import { baseScript, decision, driveToG4, git, makeSandbox, SPEC_OUTPUT } from './helpers.test-util.ts';
import type { Sandbox } from './helpers.test-util.ts';

const ID = 'T1-tenancy';

async function toGate(sb: Sandbox, script: FakeScript, gate: 'G2' | 'G3') {
  const fake = makeFakeExecutor(script);
  const deps = { executor: fake.executor, randomAudit: () => 0.99 };
  newChange(sb.root, FACTORY_HOME, sb.intent);
  transition(sb.root, ID, 'submit', { actor: { kind: 'engine' } });
  await advance(sb.root, sb.repo, ID, deps);
  await decideGate(sb.root, sb.repo, ID, decision('G1', 'approve'), deps);
  let r = await advance(sb.root, sb.repo, ID, deps);
  if (gate === 'G3') {
    await decideGate(sb.root, sb.repo, ID, decision('G2', 'decided', { notes: 'go' }), deps);
    r = await advance(sb.root, sb.repo, ID, deps);
  }
  return { fake, r };
}

test('API conventions reach the architect, spec-writer and reviewer prompts (rule IDs)', async () => {
  const sb = makeSandbox();
  try {
    const fake = makeFakeExecutor(baseScript());
    const r = await driveToG4(sb, { executor: fake.executor, randomAudit: () => 0.99 });
    assert.equal(r.state, 'G4_acceptance', r.summary);
    for (const seat of ['architect', 'spec-writer', 'reviewer'] as const) {
      const p = fake.calls.find((c) => c.seat === seat)!.prompt;
      assert.match(p, /API conventions \(company-os\/domain\/api-conventions\.md/, seat);
      for (const id of ['api.case', 'api.errors', 'api.tenancy-404', 'api.routes']) assert.ok(p.includes(`\`${id}\``), `${seat}: ${id}`);
    }
    assert.ok(!fake.calls.find((c) => c.seat === 'skeptic')!.prompt.includes('`api.routes`'), 'least privilege: not every seat gets it');
  } finally { sb.cleanup(); }
});

test('api-case: a snake_case response key in an acceptance test fails readiness with a clear gap', async () => {
  const sb = makeSandbox();
  try {
    const snake = { ...SPEC_OUTPUT, acceptanceChecks: [{ ...SPEC_OUTPUT.acceptanceChecks[0],
      testCode: SPEC_OUTPUT.acceptanceChecks[0].testCode + "test('keys', async () => { const body = await (await fetch('http://x')).json(); assert.equal(body.franchisor_id, 'a'); });\n" }] };
    const fake = makeFakeExecutor(baseScript({ 'spec-writer': () => ({ output: snake }) }));
    const r = await driveToG4(sb, { executor: fake.executor });
    assert.equal(r.blockedReason, 'loop-cap:spec');
    const spec = readJson<any>(join(workDir(sb.root, ID), 'spec.json'));
    assert.equal(spec.validation.valid, true);
    assert.equal(spec.readinessScore, 0);
    const gap = "api.case: snake_case JSON key 'franchisor_id' in test 1 (line 5); use camelCase (company-os/domain/api-conventions.md)";
    assert.deepEqual(spec.apiCase, [gap]);
    const fb = readJson<any>(join(workDir(sb.root, ID), 'spec-feedback.json'));
    assert.ok(fb.gaps.includes(gap));
    assert.ok(fake.calls.filter((c) => c.seat === 'spec-writer').at(-1)!.prompt.includes(gap), 'fed back to the spec writer');
  } finally { sb.cleanup(); }
});

test('spec pack: relevant frozen acceptance tests are included, unrelated ones and the change\'s own are not', async () => {
  const sb = makeSandbox();
  try {
    const put = (rel: string, s: string) => { mkdirSync(join(sb.repo, rel, '..'), { recursive: true }); writeFileSync(join(sb.repo, rel), s); };
    put('demo-app/test/acceptance/old-routes.acceptance.test.ts', "import { listRoutes } from '../../src/server.ts';\n// FROZEN-MARKER-SERVER\n");
    put('demo-app/test/acceptance/unrelated.acceptance.test.ts', "import test from 'node:test';\n// FROZEN-MARKER-UNRELATED\n");
    git(sb.repo, 'add', '-A');
    git(sb.repo, 'commit', '-q', '-m', 'frozen tests');
    // first spec loop fails readiness; its own test imports src/server.ts, so it would be "relevant" if not excluded
    const own = { ...SPEC_OUTPUT, readiness: { score: 10, gaps: ['x'] }, acceptanceChecks: [{ ...SPEC_OUTPUT.acceptanceChecks[0],
      testCode: SPEC_OUTPUT.acceptanceChecks[0].testCode.replace("'../../src/feature.js'", "'../../src/feature.js';\nimport '../../src/server.ts'") }] };
    let n = 0;
    const { fake, r } = await toGate(sb, baseScript({ 'spec-writer': () => ({ output: n++ === 0 ? own : SPEC_OUTPUT }) }), 'G3');
    assert.equal(r.state, 'G3_spec_freeze', r.summary);
    const prompts = fake.calls.filter((c) => c.seat === 'spec-writer').map((c) => c.prompt);
    assert.equal(prompts.length, 2);
    for (const p of prompts) {
      assert.ok(p.includes(`### ${FROZEN_TESTS_TITLE}`));
      assert.ok(p.includes('#### demo-app/test/acceptance/old-routes.acceptance.test.ts'));
      assert.ok(p.includes('FROZEN-MARKER-SERVER'));
      assert.ok(!p.includes('FROZEN-MARKER-UNRELATED'));
      assert.ok(!p.includes('#### demo-app/test/acceptance/add-tenant-isolation.acceptance.test.ts'), 'own tests excluded');
    }
  } finally { sb.cleanup(); }
});

test('frozenTestSection: route-set tests first, capped files and lines, exclusions honoured', () => {
  const wt = mkdtempSync(join(tmpdir(), 'frozen-'));
  try {
    const dir = join(wt, 'demo-app/test/acceptance');
    mkdirSync(dir, { recursive: true });
    for (let i = 1; i <= 10; i++) writeFileSync(join(dir, `a.${i}.acceptance.test.ts`), `import { openDb } from '../../src/db.ts';\n${'// filler\n'.repeat(200)}`);
    writeFileSync(join(dir, 'z.acceptance.test.ts'), "import { listRoutes } from '../../src/server.ts';\nconst COVERED = [];\n");
    writeFileSync(join(dir, 'mine.acceptance.test.ts'), "import { listRoutes } from '../../src/server.ts';\n");
    const [s] = frozenTestSection(wt, 'demo-app', ['demo-app/test/acceptance/mine.acceptance.test.ts'], '');
    const files = [...s.text!.matchAll(/^#### (.+)$/gm)].map((m) => m[1]);
    assert.equal(files.length, FROZEN_MAX_FILES);
    assert.equal(files[0], 'demo-app/test/acceptance/z.acceptance.test.ts');
    assert.ok(!files.some((f) => f.includes('mine')));
    assert.match(s.text!, /…\[81 more lines\]/);
    assert.match(s.text!, /\(3 more relevant frozen tests not shown: .*a\.8/);
    assert.deepEqual(frozenTestSection(join(wt, 'nope'), 'demo-app', [], ''), []);
  } finally { rmSync(wt, { recursive: true, force: true }); }
});

test('G2 brief groups agreed items by origin; legacy string entries still render', async () => {
  const sb = makeSandbox();
  try {
    const { r } = await toGate(sb, baseScript(), 'G2');
    assert.equal(r.state, 'G2_tradeoffs', r.summary);
    const lines = gateBrief(sb.root, ID, 'G2').split('\n');
    const i = lines.indexOf('In the intent:'), j = lines.indexOf('Added by council (trim with --notes if unwanted):');
    assert.ok(i > 0 && j > i, lines.join('\n'));
    assert.equal(lines[i + 1], '  - RLS on every table');
    assert.equal(lines[j + 1], '  - Audit table for tenant reads (+1 table, +2 tests)');
    // council logs written before origin tagging hold plain strings
    const log = readJson<any>(join(workDir(sb.root, ID), 'council-log.json'));
    putArtifact(sb.root, ID, 'council-log', 'council-log.json', { ...log, agreed: ['old plain item'] });
    const legacy = gateBrief(sb.root, ID, 'G2');
    assert.match(legacy, /Agreed \(origin not recorded\):\n {2}- old plain item/);
    assert.doesNotMatch(legacy, /In the intent:/);
    assert.deepEqual(normalizeAgreed('x'), { text: 'x' });
    assert.deepEqual(normalizeAgreed({ text: 'y', origin: 'added', costHint: '+1 test' }), { text: 'y', origin: 'added', costHint: '+1 test' });
  } finally { sb.cleanup(); }
});

test('G3 brief: contract risks (incl. api-case findings) first as bullets, then gaps as bullets', async () => {
  const sb = makeSandbox();
  try {
    const out = { ...SPEC_OUTPUT, readiness: { score: 90, gaps: ['no load test', 'copy not reviewed'], contractRisks: ['adds GET /contacts: changes the frozen route set (add-tenant-hierarchy.16)'] } };
    const { r } = await toGate(sb, baseScript({ 'spec-writer': () => ({ output: out }) }), 'G3');
    assert.equal(r.state, 'G3_spec_freeze', r.summary);
    const spec = readJson<any>(join(workDir(sb.root, ID), 'spec.json'));
    putArtifact(sb.root, ID, 'spec', 'spec.json', { ...spec, apiCase: ["api.case: snake_case JSON key 'postal_code' in test 1 (line 3); use camelCase (company-os/domain/api-conventions.md)"] });
    const lines = gateBrief(sb.root, ID, 'G3').split('\n');
    const risk = lines.indexOf('Contract risks (check first):'), gaps = lines.indexOf('Gaps:');
    assert.ok(risk > 0 && gaps > risk, lines.join('\n'));
    assert.deepEqual(lines.slice(risk + 1, gaps), [
      '  - adds GET /contacts: changes the frozen route set (add-tenant-hierarchy.16)',
      "  - api.case: snake_case JSON key 'postal_code' in test 1 (line 3); use camelCase (company-os/domain/api-conventions.md)",
    ]);
    assert.deepEqual(lines.slice(gaps + 1, gaps + 3), ['  - no load test', '  - copy not reviewed']);
    assert.ok(lines.findIndex((l) => l.startsWith('spec: ')) > gaps);
    assert.equal(loadChange(sb.root, ID).state, 'G3_spec_freeze');
  } finally { sb.cleanup(); }
});

test('G3 brief with no risks and no gaps says so', async () => {
  const sb = makeSandbox();
  try {
    const { r } = await toGate(sb, baseScript(), 'G3');
    assert.equal(r.state, 'G3_spec_freeze', r.summary);
    const b = gateBrief(sb.root, ID, 'G3');
    assert.match(b, /Contract risks \(check first\):\n {2}\(none listed\)\nGaps:\n {2}\(none\)/);
  } finally { sb.cleanup(); }
});
