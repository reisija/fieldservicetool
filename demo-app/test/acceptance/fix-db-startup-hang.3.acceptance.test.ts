// Acceptance check (protected after G3, P10/P16). Scenario: Sync test before openDb, migrate and query does not hang; Child exits on its own; Failed startup rejects; A1 acceptance file no longer hangs
// Requested path: demo-app/test/db-startup.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIMIT_MS = 10_000;

interface Run { index: number; status: number | null; signal: string | null; ms: number; output: string }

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
      resolve({ index, status, signal, ms: Date.now() - start, output });
    });
  });
}

async function runBatched(n: number, file: string, batch = 4): Promise<Run[]> {
  const runs: Run[] = [];
  for (let i = 0; i < n; i += batch) {
    const group = [];
    for (let j = i; j < Math.min(i + batch, n); j++) group.push(runChild(j, file));
    runs.push(...(await Promise.all(group)));
  }
  return runs;
}

function assertAllPassed(runs: Run[]): void {
  for (const r of runs) {
    assert.equal(r.signal, null, `run ${r.index} killed after ${r.ms} ms (hang)\n${r.output}`);
    assert.equal(r.status, 0, `run ${r.index} exited ${r.status}\n${r.output}`);
    assert.ok(r.ms < LIMIT_MS, `run ${r.index} took ${r.ms} ms`);
  }
}

test('openDb + migrate + query after a sync test: 20/20 children exit within 10 s', async () => {
  assertAllPassed(await runBatched(20, 'test/fixtures/db-startup.fixture.ts'));
});

test('openDb rejection path: child exits within 10 s', async () => {
  assertAllPassed(await runBatched(1, 'test/fixtures/db-startup-reject.fixture.ts'));
});

test('A1 acceptance file: 5/5 runs exit within 10 s', async () => {
  assertAllPassed(await runBatched(5, 'test/acceptance/add-tenant-hierarchy.16.acceptance.test.ts'));
});

