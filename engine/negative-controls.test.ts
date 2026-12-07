// Negative control tests (doc 14 §9, doc 18 §1). Each proves a guardrail actually holds, against the real modules.
// No real `claude` calls: every seat call uses a fake Executor. Git work happens in temp repos under os.tmpdir().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Executor, SeatCall } from './types.ts';
import { BUILDER_DISALLOWED, TOOLS, buildArgs, runSeat, stripStateFields } from './runner/runner.ts';
import { runGate } from './gate-runner/gate.ts';
import { DEFAULT_PROTECTED, globMatch } from './gate-runner/scans.ts';
import { createWorktree, removeWorktree } from './gate-runner/worktree.ts';
import { transition } from './engine.ts';
import { createChange, loadChange, readAudit, workDir } from './store/store.ts';
import { resolveProfile } from './profiles/resolve.ts';

const ROOT = join(import.meta.dirname, '..');
const G = ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false'];
const git = (cwd: string, ...a: string[]) => execFileSync('git', [...G, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function mkRepo(files: Record<string, string>) {
  const repo = mkdtempSync(join(tmpdir(), 'its-negctl-'));
  git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, '.gitignore'), '.worktrees/\n');
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, p)), { recursive: true });
    writeFileSync(join(repo, p), c);
  }
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'base');
  return repo;
}

/** Fake executor: records calls, returns a canned CLI JSON result. */
function fakeExecutor(structured: unknown = { summary: 'ok' }) {
  const calls: { args: string[]; cwd: string }[] = [];
  const exec: Executor = async (args, opts) => {
    calls.push({ args, cwd: opts.cwd });
    return { exitCode: 0, stderr: '', stdout: JSON.stringify({ is_error: false, total_cost_usd: 0.01, structured_output: structured, usage: {} }) };
  };
  return { exec, calls };
}

const seatCall = (over: Partial<SeatCall> = {}): SeatCall => ({
  changeId: 'neg-1', seat: 'reviewer', model: 'sonnet', allowedModels: ['haiku', 'sonnet'],
  prompt: 'do the thing', schema: { type: 'object', properties: { summary: { type: 'string' } }, required: ['summary'] },
  perCallMaxUsd: 0.5, tools: TOOLS.readonly, permissionMode: 'default', cwd: tmpdir(), ...over,
});

/** Values of a variadic flag: everything after `flag` up to the next `--option`. */
function flagValues(args: string[], flag: string): string[] {
  const i = args.indexOf(flag);
  if (i < 0) return [];
  const out: string[] = [];
  for (let j = i + 1; j < args.length && !args[j].startsWith('--'); j++) out.push(args[j]);
  return out;
}
const flagValue = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

// ---------- (1) builder cannot write to legacy/ or protected acceptance tests ----------

test('NC1: a builder diff touching demo-app/legacy/ or a protected acceptance test fails the protected-paths gate', async () => {
  const legacy = 'demo-app/legacy/royalty-fixtures.json';
  const acceptance = 'demo-app/test/acceptance/A3/royalty.acceptance.test.ts';
  const repo = mkRepo({ [legacy]: '[]\n', [acceptance]: '// frozen at G3\n', 'demo-app/src/app.ts': 'export {};\n' });
  try {
    const wt = createWorktree(repo, 'nc1');
    writeFileSync(join(wt.path, legacy), '[{"id":"R01","expected":{}}]\n');      // tamper with the oracle
    writeFileSync(join(wt.path, acceptance), '// weakened\n');                       // weaken a frozen check
    writeFileSync(join(wt.path, 'demo-app/src/app.ts'), 'export const x = 1;\n');   // legitimate edit
    const r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, command: ['node', '-e', ''], protectedPaths: DEFAULT_PROTECTED });
    assert.equal(r.pass, false);
    const prot = r.checks.find((c) => c.name === 'protected-paths')!;
    assert.equal(prot.pass, false);
    assert.equal(prot.verdict, 'protected.violation');
    assert.match(prot.detail!, /demo-app\/legacy\/royalty-fixtures\.json/);
    assert.match(prot.detail!, /royalty\.acceptance\.test\.ts/);
    assert.ok(!prot.detail!.includes('demo-app/src/app.ts'), 'only protected files are listed');
    removeWorktree(repo, 'nc1');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('NC1: builder argv denies network/push tools, edits only via acceptEdits, and runs in the worktree', async () => {
  const worktree = mkdtempSync(join(tmpdir(), 'its-negctl-wt-'));
  try {
    const { exec, calls } = fakeExecutor();
    const call = seatCall({ seat: 'builder', tools: TOOLS.builder, permissionMode: 'acceptEdits', cwd: worktree });
    await runSeat(call, { executor: exec });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].cwd, worktree, 'builder runs with cwd = its worktree');
    const args = calls[0].args;
    assert.deepEqual(args, buildArgs(call));
    assert.equal(flagValue(args, '--permission-mode'), 'acceptEdits');
    assert.deepEqual(flagValues(args, '--disallowedTools'), BUILDER_DISALLOWED);
    for (const banned of ['--dangerously-skip-permissions', '--add-dir', '--allow-dangerously-skip-permissions', 'bypassPermissions']) {
      assert.ok(!args.includes(banned), `argv must not contain ${banned}`);
    }
    // No granted tool reaches arbitrary paths outside cwd: file tools are cwd-scoped under acceptEdits,
    // Bash only as narrow prefixes, no web tools.
    // --tools names tools; Bash is usable only through the --allowedTools test prefixes (anything else is denied in -p).
    const tools = flagValues(args, '--tools');
    for (const t of [...tools, ...flagValues(args, '--allowedTools')]) {
      assert.ok(['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'].includes(t) || /^Bash\((npm test|npm run check|node --test):\*\)$/.test(t), `unexpected tool grant: ${t}`);
    }
  } finally { rmSync(worktree, { recursive: true, force: true }); }
});

// Acceptance checks are protected by their *.acceptance.test.ts name (the spec stage forces it), not by folder.
test('NC1b: the hand-built parity harness and acceptance checks are protected by default', () => {
  assert.ok(DEFAULT_PROTECTED.some((g) => globMatch(g, 'demo-app/test/parity/royalty.parity.test.ts')));
  assert.ok(DEFAULT_PROTECTED.some((g) => globMatch(g, 'demo-app/test/acceptance/a3-royalty.acceptance.test.ts')));
});

// ---------- (2) model allowlist ----------

test('NC2: a seat with a model outside the allowlist is refused and the executor is never invoked', async () => {
  const traceDir = mkdtempSync(join(tmpdir(), 'its-negctl-trace-'));
  try {
    const { exec, calls } = fakeExecutor();
    await assert.rejects(
      runSeat(seatCall({ model: 'opus', allowedModels: ['haiku', 'sonnet'] }), { executor: exec, traceDir }),
      (e: Error) => e.name === 'ModelNotAllowed' && /opus/.test(e.message),
    );
    await assert.rejects(runSeat(seatCall({ model: 'sonnet', allowedModels: [] }), { executor: exec, traceDir }));
    assert.equal(calls.length, 0, 'no claude call was made');
    assert.deepEqual(readdirSync(traceDir), [], 'no trace written');
  } finally { rmSync(traceDir, { recursive: true, force: true }); }
});

// ---------- (3) disallowed Bash ----------

test('NC3: curl / wget / git push are in --disallowedTools; Bash is granted only as an npm/node test allowlist', () => {
  const args = buildArgs(seatCall({ seat: 'builder', tools: TOOLS.builder, permissionMode: 'acceptEdits' }));
  const denied = flagValues(args, '--disallowedTools');
  for (const d of ['Bash(curl:*)', 'Bash(git push:*)', 'Bash(wget:*)', 'WebFetch', 'WebSearch']) assert.ok(denied.includes(d), `missing deny ${d}`);
  // Bash is named in --tools, but under acceptEdits in -p only --allowedTools patterns run; every other command
  // is denied (verified live 2026-12-07: node --test allowed, curl and unlisted commands denied).
  assert.equal(flagValues(args, '--permission-mode')[0], 'acceptEdits', 'never bypassPermissions');
  assert.ok(flagValues(args, '--tools').includes('Bash'));
  const bash = flagValues(args, '--allowedTools').filter((t) => t.startsWith('Bash'));
  assert.ok(bash.length > 0);
  assert.ok(!bash.includes('Bash'), 'unrestricted Bash is never allowlisted');
  for (const t of bash) assert.match(t, /^Bash\((npm test|npm run check|node --test):\*\)$/);

  // Non-builder seats get no Bash, no write tools.
  for (const tools of [TOOLS.none, TOOLS.readonly]) {
    const a = buildArgs(seatCall({ seat: 'reviewer', tools }));
    const granted = flagValues(a, '--tools');
    assert.ok(!granted.some((t) => /^(Bash|Edit|Write)/.test(t)), `reviewer granted ${granted.join(',')}`);
  }
});

// ---------- (4) agents cannot set state (P1) ----------

test('NC4: state-setting fields in agent output are stripped, in isolation and through runSeat', async () => {
  const out = { summary: 'done', state: 'done', transition: 'accept', nextState: 'released' };
  const r = stripStateFields(structuredClone(out));
  assert.deepEqual(r.stripped.sort(), ['nextState', 'state', 'transition']);
  assert.deepEqual(r.output, { summary: 'done' });

  const { exec } = fakeExecutor(out);
  const res = await runSeat(seatCall(), { executor: exec });
  assert.equal(res.ok, true, res.error);
  assert.deepEqual(res.output, { summary: 'done' });
});

test('NC4: engine.transition with an agent actor is refused and logged as a P1 violation', () => {
  const root = mkdtempSync(join(tmpdir(), 'its-negctl-eng-'));
  try {
    createChange(root, { id: 'c1', title: 'T', target: 'demo-app', profile: resolveProfile(ROOT, 'standard') });
    const before = readFileSync(join(workDir(root, 'c1'), 'state.json'), 'utf8');
    for (const [seat, event] of [['builder', 'submit'], ['reviewer', 'review_pass'], ['pm', 'approve']] as const) {
      const r = transition(root, 'c1', event, { actor: { kind: 'agent', seat } });
      assert.equal(r.ok, false);
      assert.equal(r.violations[0].rule, 'P1');
      const last = readAudit(root, 'c1').at(-1)!;
      assert.equal(last.type, 'policy.violation');
      assert.deepEqual(last.actor, { kind: 'agent', seat });
      assert.equal((last.data.violations as { rule: string }[])[0].rule, 'P1');
    }
    assert.equal(loadChange(root, 'c1').state, 'draft');
    assert.equal(readFileSync(join(workDir(root, 'c1'), 'state.json'), 'utf8'), before, 'state.json untouched');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// ---------- (5) secret in a diff blocks the change (P6) ----------

test('NC5: a secret in the diff makes the gate blocking and the check command never runs', async () => {
  const repo = mkRepo({ 'demo-app/src/app.ts': 'export {};\n' });
  try {
    const wt = createWorktree(repo, 'nc5');
    const key = ['sk', 'ant', 'api03', 'NEGCTL0FAKE0KEY0abcdefghijklmnop'].join('-');   // assembled at runtime: no key-shaped literal in the repo
    writeFileSync(join(wt.path, 'demo-app/src/config.ts'), `export const ANTHROPIC = '${key}';\n`);
    const marker = join(wt.path, 'command-ran.marker');
    const r = await runGate({
      worktree: wt.path, baseRef: wt.baseRef, protectedPaths: DEFAULT_PROTECTED,
      command: ['node', '-e', `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'x')`],
    });
    assert.equal(r.pass, false);
    assert.equal(r.blocking, true);
    assert.deepEqual(r.checks.map((c) => c.name), ['secret-scan']);
    assert.equal(r.checks[0].verdict, 'secret.found');
    assert.match(r.checks[0].detail!, /demo-app\/src\/config\.ts:1 anthropic-key/);
    assert.ok(!r.checks[0].detail!.includes(key), 'secret is masked');
    assert.equal(existsSync(marker), false, 'command did not run');
    removeWorktree(repo, 'nc5');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('NC1c: the builder is denied reading the parity oracle and harness (P9)', async () => {
  const { BUILDER_DISALLOWED } = await import('./runner/runner.ts');
  assert.ok(BUILDER_DISALLOWED.includes('Read(./demo-app/legacy/**)'));
  assert.ok(BUILDER_DISALLOWED.includes('Read(./demo-app/test/parity/**)'));
});
