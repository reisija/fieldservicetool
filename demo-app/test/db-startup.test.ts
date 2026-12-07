// Regression for the A8 startup hang: the startup fixture must exit on its own in 20/20 fresh children.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const FIXTURE = join('test', 'fixtures', 'db-startup.fixture.ts');
const RUNS = 20;
const BATCH = 4;
const LIMIT_MS = 10_000;

interface Run { index: number; status: number | null; signal: string | null; ms: number; output: string }

function runChild(index: number): Promise<Run> {
  return new Promise((resolve) => {
    const start = Date.now();
    // Drop NODE_TEST_CONTEXT inherited from the parent runner, or the child skips running the fixture.
    const { NODE_TEST_CONTEXT: _, ...env } = process.env;
    const child = spawn(process.execPath, ['--test', FIXTURE], { cwd: ROOT, env });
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

test(`startup fixture: ${RUNS}/${RUNS} children exit within ${LIMIT_MS} ms`, { timeout: 180_000 }, async () => {
  const runs: Run[] = [];
  for (let i = 0; i < RUNS; i += BATCH) {
    const group: Promise<Run>[] = [];
    for (let j = i; j < Math.min(i + BATCH, RUNS); j++) group.push(runChild(j));
    runs.push(...(await Promise.all(group)));
  }
  const killed = runs.filter((r) => r.signal !== null).map((r) => r.index);
  console.log(`db-startup: ${RUNS - killed.length}/${RUNS} exited on their own; killed runs: [${killed.join(', ')}]`);
  for (const r of runs) {
    assert.equal(r.signal, null, `run ${r.index} killed after ${r.ms} ms (hang)\n${r.output}`);
    assert.equal(r.status, 0, `run ${r.index} exited ${r.status}\n${r.output}`);
    assert.ok(r.ms < LIMIT_MS, `run ${r.index} took ${r.ms} ms`);
  }
});
