import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkMustFailFirst, checkUnchanged, passingTapTests, snapshotHashes } from './contract.ts';

const G = ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false'];
const git = (cwd: string, ...a: string[]) => execFileSync('git', [...G, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function mkApp() {
  const dir = mkdtempSync(join(tmpdir(), 'its-contract-'));
  mkdirSync(join(dir, 'src')); mkdirSync(join(dir, 'test'));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
  writeFileSync(join(dir, 'src/math.ts'), 'export const add = (a: number, b: number) => a + b;\n');
  // Genuine: imports a module the build has not written yet, so it fails on base.
  writeFileSync(join(dir, 'test/mul.acceptance.test.ts'),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\n" +
    "test('S1 mul', async () => { const m = await import('../src/mul.ts'); assert.equal(m.mul(2, 3), 6); });\n");
  // Vacuous: tests behavior that already exists.
  writeFileSync(join(dir, 'test/add.acceptance.test.ts'),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../src/math.ts';\n" +
    "test('S2 add', () => { assert.equal(add(2, 3), 5); });\n");
  // Mixed: one scenario fails on base, one already passes.
  writeFileSync(join(dir, 'test/mixed.acceptance.test.ts'),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { existsSync } from 'node:fs';\n" +
    "test('S3 new file', () => { assert.ok(existsSync('src/mul.ts')); });\ntest('S4 already true', () => { assert.ok(true); });\n");
  return dir;
}

test('passingTapTests reads top-level ok lines and ignores skips and subtests', () => {
  const tap = 'ok 1 - a\nnot ok 2 - b\nok 3 - c # SKIP why\n    ok 1 - nested\nok 4 - d\n';
  assert.deepEqual(passingTapTests(tap), ['a', 'd']);
});

test('must-fail-first: a test that fails on base passes the check', () => {
  const dir = mkApp();
  try {
    const r = checkMustFailFirst({ worktree: dir, testFiles: ['test/mul.acceptance.test.ts'] });
    assert.equal(r.pass, true, r.detail);
    assert.equal(r.verdict, undefined);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('must-fail-first: a test that passes on base is vacuous and named; genuine ones are not listed', () => {
  const dir = mkApp();
  try {
    const r = checkMustFailFirst({
      worktree: dir,
      testFiles: ['test/mul.acceptance.test.ts', 'test/add.acceptance.test.ts', 'test/mixed.acceptance.test.ts'],
    });
    assert.equal(r.pass, false);
    assert.equal(r.verdict, 'vacuous');
    assert.match(r.detail!, /test\/add\.acceptance\.test\.ts/);
    assert.match(r.detail!, /mixed\.acceptance\.test\.ts :: S4 already true/);
    assert.ok(!r.detail!.includes('mul.acceptance'), r.detail);
    assert.ok(!r.detail!.includes('S3'), r.detail);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('must-fail-first: missing test files fail with verdict missing', () => {
  const dir = mkApp();
  try {
    const r = checkMustFailFirst({ worktree: dir, testFiles: ['test/nope.test.ts'] });
    assert.equal(r.pass, false);
    assert.equal(r.verdict, 'missing');
    assert.equal(checkMustFailFirst({ worktree: dir, testFiles: [] }).verdict, 'missing');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('must-fail-first with baseRef runs against the base commit, not the built worktree', () => {
  const dir = mkApp();
  try {
    git(dir, 'init', '-q', '-b', 'main');
    git(dir, 'add', 'src', 'package.json');
    git(dir, 'commit', '-q', '-m', 'base');
    // The build already happened in the worktree: on the worktree itself the test would pass.
    writeFileSync(join(dir, 'src/mul.ts'), 'export const mul = (a: number, b: number) => a * b;\n');
    const onWorktree = checkMustFailFirst({ worktree: dir, testFiles: ['test/mul.acceptance.test.ts'] });
    assert.equal(onWorktree.verdict, 'vacuous');
    const onBase = checkMustFailFirst({ worktree: dir, testFiles: ['test/mul.acceptance.test.ts'], baseRef: 'HEAD' });
    assert.equal(onBase.pass, true, onBase.detail);
    assert.equal(git(dir, 'worktree', 'list').trim().split('\n').length, 1, 'temp checkout removed');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('snapshotHashes + checkUnchanged: P10 detects modified and deleted contract files', () => {
  const dir = mkApp();
  try {
    const files = ['test/mul.acceptance.test.ts', 'test/add.acceptance.test.ts'];
    const snap = snapshotHashes(files, dir);
    assert.deepEqual(Object.keys(snap), files);
    for (const h of Object.values(snap)) assert.match(h, /^[0-9a-f]{64}$/);
    assert.equal(checkUnchanged(snap, dir).pass, true);

    writeFileSync(join(dir, files[0]), '// weakened\n');
    unlinkSync(join(dir, files[1]));
    const r = checkUnchanged(snap, dir);
    assert.equal(r.pass, false);
    assert.equal(r.verdict, 'protected.changed');
    assert.match(r.detail!, /mul\.acceptance\.test\.ts: modified/);
    assert.match(r.detail!, /add\.acceptance\.test\.ts: deleted/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
