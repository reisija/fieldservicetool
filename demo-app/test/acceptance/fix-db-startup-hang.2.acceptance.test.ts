// Acceptance check (protected after G3, P10/P16). Scenario: Failed startup rejects and the process exits
// Requested path: demo-app/test/acceptance/fix-db-startup-hang.2.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
const LIMIT_MS = 10_000;

test('openDb rejection path: fixture passes and child exits within 10 s', { timeout: 30_000 }, async () => {
  const r = await new Promise<{ status: number | null; signal: string | null; ms: number; output: string }>((resolve) => {
    const start = Date.now();
    const child = spawn(process.execPath, ['--test', join('test', 'fixtures', 'db-startup-reject.fixture.ts')], { cwd: ROOT });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    const killer = setTimeout(() => child.kill('SIGKILL'), LIMIT_MS);
    child.on('close', (status, signal) => {
      clearTimeout(killer);
      resolve({ status, signal, ms: Date.now() - start, output });
    });
  });
  assert.equal(r.signal, null, `killed after ${r.ms} ms (timer leak or hang)\n${r.output}`);
  assert.equal(r.status, 0, `exited ${r.status}\n${r.output}`);
  assert.ok(r.ms < LIMIT_MS, `took ${r.ms} ms`);
});

