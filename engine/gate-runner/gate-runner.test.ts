import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorktree, removeWorktree, changedFiles, diffText, commitAll } from './worktree.ts';
import { scanSecrets, scanProtectedPaths, scanScope, globMatch, DEFAULT_PROTECTED } from './scans.ts';
import { runGate, parseTestSummary } from './gate.ts';
import { verifyHandoff } from './handoff.ts';

const G = ['-c', 'user.name=test', '-c', 'user.email=test@example.com'];
function git(cwd: string, ...a: string[]) { return execFileSync('git', [...G, ...a], { cwd, encoding: 'utf8' }); }

function mkRepo() {
  const repo = mkdtempSync(join(tmpdir(), 'gate-'));
  git(repo, 'init', '-q', '-b', 'main');
  mkdirSync(join(repo, 'src')); mkdirSync(join(repo, 'demo-app/legacy'), { recursive: true });
  writeFileSync(join(repo, 'src/a.ts'), 'a\n');
  writeFileSync(join(repo, 'demo-app/legacy/old.ts'), 'old\n');
  writeFileSync(join(repo, '.gitignore'), '.worktrees/\n');
  git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'init');
  return repo;
}
const PASS = ['node', '-e', 'process.exit(0)'];

test('worktree create/remove', () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c1');
    assert.equal(wt.branch, 'change/c1');
    assert.match(wt.baseRef, /^[0-9a-f]{40}$/);
    assert.ok(existsSync(join(wt.path, 'src/a.ts')));
    removeWorktree(repo, 'c1');
    assert.ok(!existsSync(wt.path));
    assert.equal(git(repo, 'branch', '--list', 'change/c1').trim(), '');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('changedFiles sees modified, untracked, committed', () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c2');
    writeFileSync(join(wt.path, 'committed.ts'), 'x\n');
    commitAll(wt.path, 'add committed');
    writeFileSync(join(wt.path, 'src/a.ts'), 'changed\n');
    writeFileSync(join(wt.path, 'new.ts'), 'n\n');
    assert.deepEqual(changedFiles(wt.path, wt.baseRef), ['committed.ts', 'new.ts', 'src/a.ts']);
    assert.match(diffText(wt.path, wt.baseRef), /\+\+\+ b\/new\.ts/);
    removeWorktree(repo, 'c2');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('secrets in new file are blocking and masked', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c3');
    const aws = 'AKIAABCDEFGHIJKLMNOP';
    const ant = 'sk-ant-abcdefghijklmnopqrstuvwxyz123456';
    writeFileSync(join(wt.path, 'leak.ts'), `const a = '${aws}';\nconst b = '${ant}';\n`);
    const r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, command: PASS, protectedPaths: DEFAULT_PROTECTED });
    assert.equal(r.pass, false); assert.equal(r.blocking, true);
    assert.equal(r.checks.length, 1);
    const d = r.checks[0].detail!;
    assert.match(d, /leak\.ts:1 aws-access-key/); assert.match(d, /leak\.ts:2 anthropic-key/);
    assert.ok(!d.includes(aws) && !d.includes(ant));
    removeWorktree(repo, 'c3');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('protected and scope failures', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c4');
    writeFileSync(join(wt.path, 'demo-app/legacy/old.ts'), 'edited\n');
    writeFileSync(join(wt.path, 'src/a.ts'), 'edited\n');
    let r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, command: PASS, protectedPaths: DEFAULT_PROTECTED });
    assert.equal(r.pass, false); assert.equal(r.blocking, false);
    assert.equal(r.checks.find(c => c.name === 'protected-paths')!.pass, false);
    r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, command: PASS, protectedPaths: [], allowedPaths: ['demo-app/legacy/**'] });
    assert.equal(r.checks.find(c => c.name === 'scope')!.pass, false);
    removeWorktree(repo, 'c4');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('failing command not blocking; clean passes', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c5');
    writeFileSync(join(wt.path, 'src/b.ts'), 'b\n');
    const base = { worktree: wt.path, baseRef: wt.baseRef, protectedPaths: DEFAULT_PROTECTED, allowedPaths: ['src/**'] };
    let r = await runGate({ ...base, command: ['node', '-e', 'process.exit(1)'] });
    assert.equal(r.pass, false); assert.equal(r.blocking, false);
    r = await runGate({ ...base, command: PASS });
    assert.equal(r.pass, true); assert.deepEqual(r.changedFiles, ['src/b.ts']); assert.ok(r.runId);
    removeWorktree(repo, 'c5');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('timeout fails and output tail is bounded', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c6');
    let r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, protectedPaths: [], timeoutMs: 300, command: ['node', '-e', 'setTimeout(()=>{},10000)'] });
    assert.equal(r.pass, false);
    r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, protectedPaths: [], command: ['node', '-e', 'console.log("x".repeat(20000))'] });
    assert.ok(r.checks.at(-1)!.detail!.length <= 4096);
    removeWorktree(repo, 'c6');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('scanSecrets patterns', () => {
  const mk = (l: string) => `+++ b/f.ts\n@@ -0,0 +1,1 @@\n+${l}\n`;
  assert.equal(scanSecrets(mk('-----BEGIN RSA PRIVATE KEY-----')).pass, false);
  assert.equal(scanSecrets(mk('t = "ghp_' + 'a'.repeat(36) + '"')).pass, false);
  const g = scanSecrets(mk('password = "hunter2hunter2hunter2"'));
  assert.equal(g.pass, false); assert.ok(!g.detail!.includes('hunter2hunter2hunter2'));
  assert.equal(scanSecrets(mk('const password = "short"')).pass, true);
  assert.equal(scanSecrets('+++ b/f\n@@ -1 +1 @@\n-AKIAABCDEFGHIJKLMNOP\n').pass, true); // removed line
});

test('glob matcher', () => {
  assert.ok(globMatch('demo-app/legacy/**', 'demo-app/legacy/a/b.ts'));
  assert.ok(!globMatch('demo-app/legacy/**', 'demo-app/other.ts'));
  assert.ok(globMatch('**/*.acceptance.test.ts', 'a/b/x.acceptance.test.ts'));
  assert.ok(globMatch('**/*.acceptance.test.ts', 'x.acceptance.test.ts'));
  assert.ok(globMatch('src/*.ts', 'src/a.ts'));
  assert.ok(!globMatch('src/*.ts', 'src/x/a.ts'));
  assert.ok(globMatch('company-os/constitution.md', 'company-os/constitution.md'));
  assert.ok(!globMatch('bench/**', 'benchmark/a.ts'));
  assert.equal(scanProtectedPaths(['bench/x'], DEFAULT_PROTECTED).pass, false);
  assert.equal(scanScope(['a/b'], ['a/**']).pass, true);
});

test('parseTestSummary', () => {
  assert.deepEqual(parseTestSummary('# tests 3\n# pass 2\n# fail 1\n'), { pass: 2, fail: 1 });
  assert.equal(parseTestSummary('nothing'), null);
});

test('verifyHandoff', () => {
  const ok = verifyHandoff({ filesChanged: ['a', 'b'], testsPass: true }, { changedFiles: ['b', 'a'], commandPass: true });
  assert.equal(ok.pass, true);
  const phantom = verifyHandoff({ filesChanged: ['a', 'z'], testsPass: true }, { changedFiles: ['a'], commandPass: true });
  assert.equal(phantom.verdict, 'handoff.mismatch'); assert.match(phantom.detail!, /z/);
  const omit = verifyHandoff({ filesChanged: ['a'], testsPass: true }, { changedFiles: ['a', 'q'], commandPass: true });
  assert.equal(omit.pass, false);
  const lie = verifyHandoff({ filesChanged: ['a'], testsPass: true }, { changedFiles: ['a'], commandPass: false });
  assert.equal(lie.pass, false);
  assert.equal(verifyHandoff({ filesChanged: ['a'], testsPass: false }, { changedFiles: ['a'], commandPass: false }).pass, true);
});

test('changedFiles sees staged, deleted and both sides of a rename', () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c7');
    git(wt.path, 'mv', 'demo-app/legacy/old.ts', 'src/moved.ts');   // staged rename out of a protected path
    git(wt.path, 'rm', '-q', 'src/a.ts');                            // staged delete
    writeFileSync(join(wt.path, 'staged.ts'), 's\n'); git(wt.path, 'add', 'staged.ts');
    rmSync(join(wt.path, '.gitignore'));                             // unstaged delete
    const files = changedFiles(wt.path, wt.baseRef);
    assert.deepEqual(files, ['.gitignore', 'demo-app/legacy/old.ts', 'src/a.ts', 'src/moved.ts', 'staged.ts']);
    assert.equal(scanProtectedPaths(files, DEFAULT_PROTECTED).pass, false);
    removeWorktree(repo, 'c7');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('secret in untracked nested file and in a committed change are found; masks never leak', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c8');
    writeFileSync(join(wt.path, 'src/a.ts'), 'a\nconst password = "correct-horse-battery";\n');
    commitAll(wt.path, 'commit secret');                                       // committed since baseRef
    mkdirSync(join(wt.path, 'cfg/deep'), { recursive: true });
    writeFileSync(join(wt.path, 'cfg/deep/.env'), 'X=1\nSTRIPE_API_KEY=sk_live_abcdefghijklmnop\n');  // untracked dotfile
    const r = scanSecrets(diffText(wt.path, wt.baseRef));
    assert.equal(r.pass, false);
    assert.match(r.detail!, /cfg\/deep\/\.env:2 env-secret/);
    assert.match(r.detail!, /src\/a\.ts:2 generic-secret/);
    for (const s of ['sk_live_abcdefghijklmnop', 'correct-horse-battery', 'abcd', 'mnop', 'corr', 'tery']) assert.ok(!r.detail!.includes(s), s);
    removeWorktree(repo, 'c8');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('scanSecrets: added content starting with "++ " is scanned, not taken as a header', () => {
  const diff = '+++ b/f.ts\n@@ -1,1 +1,3 @@\n-- old\n+++ AKIAABCDEFGHIJKLMNOP\n+x\n';
  const r = scanSecrets(diff);
  assert.equal(r.pass, false);
  assert.match(r.detail!, /^f\.ts:1 aws-access-key AKIA\*+ \(len 20\)$/);
  assert.equal(scanSecrets('+++ b/f\n@@ -1,2 +1,1 @@\n--- AKIAABCDEFGHIJKLMNOP\n x\n').pass, true); // removed line
});

test('glob matcher edge cases', () => {
  assert.ok(globMatch('**', 'a/b/c'));
  assert.ok(globMatch('**/x.ts', 'x.ts'));
  assert.ok(globMatch('a/**/b.ts', 'a/b.ts'));
  assert.ok(globMatch('a/**/b.ts', 'a/x/y/b.ts'));
  assert.ok(!globMatch('a/**/b.ts', 'a/x/y/c.ts'));
  assert.ok(globMatch('**/*.ts', '.hidden/.x.ts'));
  assert.ok(globMatch('**/.env', 'cfg/.env'));
  assert.ok(globMatch('demo-app/legacy/', 'demo-app/legacy/x/y.json'));
  assert.ok(globMatch('./src/*.ts', 'src/a.ts'));
  assert.ok(!globMatch('src/a.ts', 'src/a.tsx'));
  assert.ok(!globMatch('src/a.ts', 'src/aXts'));     // '.' is literal
});

test('parseTestSummary: spec reporter form and multiple runs', () => {
  assert.deepEqual(parseTestSummary('ℹ tests 3\nℹ suites 0\nℹ pass 3\nℹ fail 0\nℹ duration_ms 5\n'), { pass: 3, fail: 0 });
  assert.deepEqual(parseTestSummary('\x1b[34mℹ pass 2\x1b[39m\n\x1b[34mℹ fail 1\x1b[39m\n'), { pass: 2, fail: 1 });
  assert.deepEqual(parseTestSummary('# pass 2\n# fail 0\n...\n# pass 5\n# fail 1\n'), { pass: 7, fail: 1 });
  assert.equal(parseTestSummary('# Subtest: pass 1 thing\n'), null);
});

test('timeout kills grandchildren and returns promptly', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c9');
    const t0 = Date.now();
    const r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, protectedPaths: [], timeoutMs: 300,
      command: ['sh', '-c', 'sleep 30 & sleep 30 & wait'] });
    assert.ok(Date.now() - t0 < 5000, 'returned promptly');
    assert.equal(r.pass, false);
    assert.match(r.checks.at(-1)!.detail!, /timed out/);
    removeWorktree(repo, 'c9');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('a failing nested node --test fails the gate even when the gate runs under node --test', async () => {
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c10');
    writeFileSync(join(wt.path, 'src/f.test.mjs'), "import { test } from 'node:test'; test('x', () => { throw new Error('no'); });\n");
    const r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, protectedPaths: [], command: [process.execPath, '--test', 'src/f.test.mjs'] });
    assert.equal(r.pass, false);
    assert.equal(r.checks.at(-1)!.verdict, 'pass=0 fail=1');
    removeWorktree(repo, 'c10');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('scanOracleReferences flags demo-app code that reads the parity oracle (P9)', async () => {
  const { scanOracleReferences } = await import('./scans.ts');
  const leak = "+++ b/demo-app/test/sneaky.test.ts\n+const f = readFileSync('../legacy/royalty-fixtures.json');\n";
  const r = scanOracleReferences(leak);
  assert.equal(r.pass, false);
  assert.equal(r.verdict, 'oracle.reference');
  assert.match(r.detail ?? '', /demo-app\/test\/sneaky\.test\.ts/);
  const factory = "+++ b/engine/gate-runner/scans.ts\n+const P = 'demo-app/legacy/**';\n";
  assert.equal(scanOracleReferences(factory).pass, true, 'factory code may name the path');
  assert.equal(scanOracleReferences("+++ b/demo-app/src/x.ts\n+export const legacyMode = true;\n").pass, true);
});

test('authorized amendment: only the named protected file is exempt from protected and scope checks', async () => {
  const repo = mkRepo();
  try {
    mkdirSync(join(repo, 'demo-app/test/acceptance'), { recursive: true });
    writeFileSync(join(repo, 'demo-app/test/acceptance/a1.16.acceptance.test.ts'), 'old\n');
    writeFileSync(join(repo, 'demo-app/test/acceptance/a1.17.acceptance.test.ts'), 'old\n');
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'a1');
    const wt = createWorktree(repo, 'c5');
    writeFileSync(join(wt.path, 'demo-app/test/acceptance/a1.16.acceptance.test.ts'), 'amended\n');
    const amendedPaths = ['demo-app/test/acceptance/a1.16.acceptance.test.ts'];
    let r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, command: PASS, protectedPaths: DEFAULT_PROTECTED, allowedPaths: ['src/**'], amendedPaths });
    assert.equal(r.pass, true, JSON.stringify(r.checks));
    assert.match(r.checks.find(c => c.name === 'protected-amendment')!.detail!, /a1\.16/);
    writeFileSync(join(wt.path, 'demo-app/test/acceptance/a1.17.acceptance.test.ts'), 'sneaky\n');
    r = await runGate({ worktree: wt.path, baseRef: wt.baseRef, command: PASS, protectedPaths: DEFAULT_PROTECTED, amendedPaths });
    assert.equal(r.checks.find(c => c.name === 'protected-paths')!.pass, false);
    assert.match(r.checks.find(c => c.name === 'protected-paths')!.detail!, /a1\.17/);
    removeWorktree(repo, 'c5');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('syncBranch: replays the change onto freeze+main; diff vs new base is only the change; conflict leaves branch unchanged', async () => {
  const { syncBranch } = await import('./worktree.ts');
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c6');
    writeFileSync(join(wt.path, 'spec.md'), 'spec\n');
    const freeze = commitAll(wt.path, 'freeze');
    writeFileSync(join(wt.path, 'src/feature.ts'), 'feature\n');
    commitAll(wt.path, 'build');
    writeFileSync(join(repo, 'src/fix.ts'), 'fix\n'); git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'main fix');
    const { newBase } = syncBranch(wt.path, wt.branch, freeze, 'main');
    assert.ok(existsSync(join(wt.path, 'src/fix.ts')), 'main fix present');
    assert.ok(existsSync(join(wt.path, 'src/feature.ts')), 'change work kept');
    assert.deepEqual(changedFiles(wt.path, newBase), ['src/feature.ts']);
    // conflict: main and the change edit the same line
    writeFileSync(join(wt.path, 'src/a.ts'), 'change\n'); commitAll(wt.path, 'change a');
    const head = git(wt.path, 'rev-parse', 'HEAD').trim();
    writeFileSync(join(repo, 'src/a.ts'), 'main\n'); git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'main a');
    assert.throws(() => syncBranch(wt.path, wt.branch, newBase, 'main'), /sync conflict/);
    assert.equal(git(wt.path, 'rev-parse', 'HEAD').trim().length, 40);
    assert.equal(git(wt.path, 'show', 'HEAD:src/a.ts'), 'change\n');
    assert.equal(git(wt.path, 'rev-parse', '--abbrev-ref', 'HEAD').trim(), wt.branch);
    void head;
    removeWorktree(repo, 'c6');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('syncBranchKeepConflicts: clean sync behaves like syncBranch; conflict leaves markers on newBase for the builder', async () => {
  const { syncBranchKeepConflicts } = await import('./worktree.ts');
  const repo = mkRepo();
  try {
    const wt = createWorktree(repo, 'c7');
    writeFileSync(join(wt.path, 'spec.md'), 'spec\n');
    const freeze = commitAll(wt.path, 'freeze');
    writeFileSync(join(wt.path, 'src/a.ts'), 'change\n'); commitAll(wt.path, 'build');
    writeFileSync(join(repo, 'src/a.ts'), 'main\n'); writeFileSync(join(repo, 'src/other.ts'), 'other\n');
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'main');
    const r = syncBranchKeepConflicts(wt.path, wt.branch, freeze, 'main');
    assert.deepEqual(r.conflicts, ['src/a.ts']);
    const { readFileSync } = await import('node:fs');
    assert.match(readFileSync(join(wt.path, 'src/a.ts'), 'utf8'), /<<<<<<<[\s\S]*main[\s\S]*=======[\s\S]*change[\s\S]*>>>>>>>/);
    assert.ok(existsSync(join(wt.path, 'src/other.ts')), 'main changes present');
    assert.ok(existsSync(join(wt.path, 'spec.md')), 'freeze content present');
    assert.equal(git(wt.path, 'rev-parse', 'HEAD').trim(), r.newBase);
    assert.equal(git(wt.path, 'rev-parse', '--abbrev-ref', 'HEAD').trim(), wt.branch);
    removeWorktree(repo, 'c7');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
