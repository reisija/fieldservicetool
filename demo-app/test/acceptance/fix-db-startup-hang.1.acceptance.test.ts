// Acceptance check (protected after G3, P10/P16). Scenario: Sync test before openDb, migrate and query does not hang
// Requested path: demo-app/test/acceptance/fix-db-startup-hang.1.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
const LIMIT_MS = 10_000;

interface Run { index: number; file: string; status: number | null; signal: string | null; ms: number; output: string }

function runChild(index: number, file: string): Promise<Run> {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(process.execPath, ['--test', file], { cwd: ROOT });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    const killer = setTimeout(() => child.kill('SIGKILL'), LIMIT_MS);
    child.on('close', (status, signal) => {
      clearTimeout(killer);
      resolve({ index, file, status, signal, ms: Date.now() - start, output });
    });
  });
}

async function runBatched(n: number, file: string, batch = 4): Promise<Run[]> {
  const runs: Run[] = [];
  for (let i = 0; i < n; i += batch) {
    const group: Promise<Run>[] = [];
    for (let j = i; j < Math.min(i + batch, n); j++) group.push(runChild(j, file));
    runs.push(...(await Promise.all(group)));
  }
  return runs;
}

function assertRuns(runs: Run[], n: number) {
  assert.equal(runs.length, n);
  for (const r of runs) {
    assert.equal(r.signal, null, `${r.file} run ${r.index} killed after ${r.ms} ms (hang)\n${r.output}`);
    assert.equal(r.status, 0, `${r.file} run ${r.index} exited ${r.status}\n${r.output}`);
    assert.ok(r.ms < LIMIT_MS, `${r.file} run ${r.index} took ${r.ms} ms`);
  }
}

test('openDb + migrate + query after a sync test: 20/20 children exit within 10 s; A1 file 5/5', { timeout: 180_000 }, async () => {
  assertRuns(await runBatched(20, join('test', 'fixtures', 'db-startup.fixture.ts')), 20);
  assertRuns(await runBatched(5, join('test', 'acceptance', 'add-tenant-hierarchy.16.acceptance.test.ts')), 5);
});

