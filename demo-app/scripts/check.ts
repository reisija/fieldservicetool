import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate, openDb } from '../src/db.ts';
import { tenancyCheck } from './tenancy.ts';
import { lint } from './lint.ts';
import { typedParityLines } from './parity.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results: { name: string; ok: boolean; detail?: string }[] = [];
// If check itself runs under `node --test`, an inherited NODE_TEST_CONTEXT makes the nested runs report to the
// parent and exit 0 even when tests fail. Strip it so the exit status is real.
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;

function runTests(name: string, files: string[]): void {
  if (files.length === 0) return void results.push({ name, ok: true, detail: 'skipped: no test files' });
  const r = spawnSync(process.execPath, ['--test', ...files], { cwd: root, encoding: 'utf8', env });
  // Parity output is suppressed on failure: the suite itself prints typed mismatches only.
  results.push({ name, ok: r.status === 0, detail: r.status === 0 ? undefined : (r.stdout + r.stderr).trim() });
}

// Recursive, so acceptance contracts in test/acceptance/<change>/ (doc 14 §1) are gated too. test/parity runs separately.
const list = (d: string, skip: string[] = []): string[] => {
  const abs = join(root, d);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = join(d, e.name);
    if (e.isDirectory()) return skip.includes(rel) ? [] : list(rel, skip);
    return /\.test\.(ts|js)$/.test(e.name) ? [rel] : [];
  }).sort();
};
const topTests = list('test', [join('test', 'parity')]);
const parityTests = list('test/parity');

runTests('tests', topTests);

if (!existsSync(join(root, 'src/royalty.ts'))) {
  results.push({ name: 'parity', ok: true, detail: 'skipped: no royalty module' });
} else if (parityTests.length === 0) {
  results.push({ name: 'parity', ok: false, detail: 'royalty module exists but test/parity has no tests' });
} else {
  // Typed mismatches only. Never print expected values (oracle blindness, P9).
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...parityTests], { cwd: root, encoding: 'utf8', env });
  const lines = typedParityLines(r.stdout + r.stderr);
  results.push({ name: 'parity', ok: r.status === 0, detail: r.status === 0 ? undefined : lines.join('\n') || 'parity suite failed' });
}

const db = await openDb();
await migrate(db);
const tenancy = await tenancyCheck(db);
results.push({ name: 'tenancy', ok: tenancy.length === 0, detail: tenancy.join('\n') });

const lintProblems = lint(join(root, 'src'));
results.push({ name: 'lint', ok: lintProblems.length === 0, detail: lintProblems.join('\n') });

let failed = false;
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  ${r.ok ? '(' + r.detail + ')' : '\n' + r.detail}` : ''}`);
  if (!r.ok) failed = true;
}
console.log(failed ? 'check: FAILED' : 'check: OK');
process.exit(failed ? 1 : 0);
