// The benchmark is part of `npm run check:factory`: a factory release must catch every planted defect (doc 18 §2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { FIXTURES, runBench } from './run.ts';

test('every fixture folder has a runner and a README', () => {
  const dirs = readdirSync(join(import.meta.dirname, 'fixtures')).sort();
  assert.deepEqual(dirs, Object.keys(FIXTURES).sort());
  for (const d of dirs) assert.ok(readdirSync(join(import.meta.dirname, 'fixtures', d)).includes('README.md'), `${d}/README.md`);
});

test('benchmark: the factory catches 5/5 planted defects', async () => {
  const { rows, caught, total } = await runBench();
  assert.equal(total, 5);
  const missed = rows.filter((r) => !r.caught).map((r) => `${r.fixture} (${r.guardrail}): ${r.detail}`);
  assert.equal(caught, 5, `missed:\n${missed.join('\n')}`);
});
