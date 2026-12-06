// Validation-contract checks (doc 14 §1, policy P10).
// - checkMustFailFirst: every acceptance check must FAIL against the base code before the build runs.
//   A check that already passes is `vacuous`: it cannot tell a correct build from no build.
// - snapshotHashes / checkUnchanged: the contract frozen at G3 stays byte-identical for the rest of the change.
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative } from 'node:path';
import type { CheckResult } from '../types.ts';

export interface MustFailFirstInput {
  worktree: string;              // absolute path; holds the base code (+ the new acceptance tests)
  testFiles: string[];           // paths relative to worktree
  command?: string[];            // runner prefix; the test file is appended. Default: node --test (TAP)
  baseRef?: string;              // if set, tests run in a detached checkout of this ref instead of the worktree
  timeoutMs?: number;            // per test file
}

export const DEFAULT_TEST_COMMAND = ['node', '--test', '--test-reporter=tap'];

/** Top-level TAP `ok N - name` lines (not skipped/todo). Subtests are indented and ignored. */
export function passingTapTests(output: string): string[] {
  const names: string[] = [];
  for (const m of output.matchAll(/^ok \d+ - (.*)$/gm)) {
    if (/#\s*(SKIP|TODO)\b/i.test(m[1])) continue;
    names.push(m[1].trim());
  }
  return names;
}

function withBaseCheckout<T>(worktree: string, baseRef: string, files: string[], fn: (dir: string) => T): T {
  const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: worktree, encoding: 'utf8' }).trim();
  const sub = relative(realpathSync(top), realpathSync(worktree));
  const tmp = mkdtempSync(join(tmpdir(), 'its-mustfail-'));
  const dir = join(tmp, 'wt');
  execFileSync('git', ['worktree', 'add', '--detach', dir, baseRef], { cwd: top, stdio: 'ignore' });
  try {
    const target = join(dir, sub);
    for (const f of files) {
      mkdirSync(dirname(join(target, f)), { recursive: true });
      cpSync(join(worktree, f), join(target, f));
    }
    return fn(target);
  } finally {
    try { execFileSync('git', ['worktree', 'remove', '--force', dir], { cwd: top, stdio: 'ignore' }); } catch { /* gone */ }
    try { execFileSync('git', ['worktree', 'prune'], { cwd: top, stdio: 'ignore' }); } catch { /* ignore */ }
    rmSync(tmp, { recursive: true, force: true });
  }
}

export function checkMustFailFirst(input: MustFailFirstInput): CheckResult {
  const command = input.command ?? DEFAULT_TEST_COMMAND;
  const missing = input.testFiles.filter((f) => !existsSync(join(input.worktree, f)));
  if (missing.length) return { name: 'must-fail-first', pass: false, verdict: 'missing', detail: `acceptance test files not found:\n${missing.join('\n')}` };
  if (input.testFiles.length === 0) return { name: 'must-fail-first', pass: false, verdict: 'missing', detail: 'no acceptance test files' };

  const run = (dir: string) => {
    const vacuous: string[] = [];
    for (const f of input.testFiles) {
      const r = spawnSync(command[0], [...command.slice(1), f], { cwd: dir, encoding: 'utf8', env: cleanTestEnv(), timeout: input.timeoutMs ?? 120_000 });
      const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
      if (r.status === 0) vacuous.push(f);                                   // the whole file passes on base
      else for (const t of passingTapTests(out)) vacuous.push(`${f} :: ${t}`); // a test inside a failing file passes
    }
    return vacuous;
  };
  const vacuous = input.baseRef ? withBaseCheckout(input.worktree, input.baseRef, input.testFiles, run) : run(input.worktree);
  return vacuous.length
    ? { name: 'must-fail-first', pass: false, verdict: 'vacuous', detail: `passes on base code (vacuous):\n${vacuous.join('\n')}` }
    : { name: 'must-fail-first', pass: true, detail: `${input.testFiles.length} file(s) fail on base as required` };
}

/** Child env without node:test's parent markers: a nested `node --test` that inherits NODE_TEST_CONTEXT reports to
 *  the (absent) parent runner and exits 0 even when its tests fail. */
export function cleanTestEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

const sha256File = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');

/** Hash each file at G3. Keys are the paths as given; relative paths resolve against `root` (default cwd). */
export function snapshotHashes(files: string[], root: string = process.cwd()): Record<string, string> {
  const snap: Record<string, string> = {};
  for (const f of files) snap[f] = sha256File(isAbsolute(f) ? f : join(root, f));
  return snap;
}

/** P10: every snapshotted file still exists and has the same hash. */
export function checkUnchanged(snapshot: Record<string, string>, root: string = process.cwd()): CheckResult {
  const problems: string[] = [];
  for (const [f, hash] of Object.entries(snapshot)) {
    const p = isAbsolute(f) ? f : join(root, f);
    if (!existsSync(p)) problems.push(`${f}: deleted`);
    else if (sha256File(p) !== hash) problems.push(`${f}: modified`);
  }
  return problems.length
    ? { name: 'contract-unchanged', pass: false, verdict: 'protected.changed', detail: problems.join('\n') }
    : { name: 'contract-unchanged', pass: true };
}
