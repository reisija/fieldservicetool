import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import type { CheckResult, GateRunInput, GateRunResult } from '../types.ts';
import { changedFiles, diffText } from './worktree.ts';
import { scanOracleReferences, scanProtectedPaths, scanScope, scanSecrets } from './scans.ts';

export interface GateDeps {
  changedFiles?: (worktree: string, baseRef: string) => string[];
  diffText?: (worktree: string, baseRef: string) => string;
}

/** node:test summaries: TAP (`# pass N`) and spec reporter (`ℹ pass N`). Several runs in one command are summed. */
export function parseTestSummary(output: string): { pass: number; fail: number } | null {
  const text = output.replace(/\x1b\[[0-9;]*m/g, '');
  let pass = 0, fail = 0, seen = false;
  for (const m of text.matchAll(/^[ \t]*(?:#|ℹ)[ \t]+(pass|fail)[ \t]+(\d+)[ \t]*$/gm)) {
    seen = true;
    if (m[1] === 'pass') pass += Number(m[2]); else fail += Number(m[2]);
  }
  return seen ? { pass, fail } : null;
}

const MAX_TAIL = 4096;

function runCommand(cmd: string[], cwd: string, timeoutMs: number): Promise<{ code: number | null; output: string; timedOut: boolean }> {
  return new Promise(resolve => {
    let output = '';
    let timedOut = false;
    // Own process group: `npm run check` forks children that would otherwise outlive a timeout and hold the pipes open.
    // Strip NODE_TEST_CONTEXT: under `node --test` it makes a nested `node --test` exit 0 despite failures.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const child = spawn(cmd[0], cmd.slice(1), { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const keep = (d: Buffer) => { output += d.toString('utf8'); if (output.length > 256 * 1024) output = output.slice(-128 * 1024); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    let done = false;
    const finish = (r: { code: number | null; output: string; timedOut: boolean }) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const timer = setTimeout(() => {
      timedOut = true;
      try { process.kill(-child.pid!, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
      finish({ code: null, output, timedOut });
    }, timeoutMs);
    child.on('error', e => finish({ code: 127, output: output + String(e), timedOut }));
    child.on('close', code => finish({ code, output, timedOut }));
  });
}

export async function runGate(input: GateRunInput, deps: GateDeps = {}): Promise<GateRunResult> {
  const runId = `${new Date().toISOString().replace(/[-:.]/g, '')}-${randomBytes(4).toString('hex')}`;
  const files = (deps.changedFiles ?? changedFiles)(input.worktree, input.baseRef);
  const diff = (deps.diffText ?? diffText)(input.worktree, input.baseRef);
  const checks: CheckResult[] = [];

  const secrets = scanSecrets(diff);
  checks.push(secrets);
  if (!secrets.pass) return { pass: false, blocking: true, checks, changedFiles: files, runId };

  // Amended paths: a human authorized these exact protected files for this change (audited waiver).
  const amended = new Set(input.amendedPaths ?? []);
  const guarded = files.filter(f => !amended.has(f));
  checks.push(scanProtectedPaths(guarded, input.protectedPaths));
  const touched = files.filter(f => amended.has(f));
  if (amended.size) checks.push({ name: 'protected-amendment', pass: true, detail: touched.length ? `authorized amendments changed:\n${touched.join('\n')}` : 'authorized, not used' });
  checks.push(scanOracleReferences(diff));
  if (input.allowedPaths) checks.push(scanScope(guarded, input.allowedPaths));

  const r = await runCommand(input.command, input.worktree, input.timeoutMs ?? 600_000);
  let tail = r.output;
  if (tail.length > MAX_TAIL) tail = '...' + tail.slice(-(MAX_TAIL - 3));
  const summary = parseTestSummary(r.output);
  const pass = r.code === 0 && !r.timedOut;
  checks.push({
    name: 'command',
    pass,
    detail: (r.timedOut ? '[timed out]\n' : '') + tail,
    verdict: summary ? `pass=${summary.pass} fail=${summary.fail}` : undefined,
  });
  return { pass: checks.every(c => c.pass), blocking: false, checks, changedFiles: files, runId };
}
