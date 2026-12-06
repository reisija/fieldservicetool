import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
// The node_modules that actually holds PGlite. In a git worktree it can sit above the repo root, not at app/../node_modules.
const pglite = fileURLToPath(import.meta.resolve('@electric-sql/pglite'));
const nodeModules = pglite.slice(0, pglite.lastIndexOf(`${sep}node_modules${sep}`) + `${sep}node_modules`.length);

/** Copy of demo-app in os.tmpdir(), with node_modules linked so PGlite resolves. */
function sandbox(): string {
  const base = mkdtempSync(join(tmpdir(), 'check-'));
  const dir = join(base, 'demo-app');
  for (const d of ['src', 'scripts', 'migrations']) cpSync(join(app, d), join(dir, d), { recursive: true });
  cpSync(join(app, 'package.json'), join(dir, 'package.json'));
  mkdirSync(join(dir, 'test'));
  symlinkSync(nodeModules, join(base, 'node_modules'), 'dir');
  return dir;
}
const run = (dir: string) => spawnSync(process.execPath, ['scripts/check.ts'], { cwd: dir, encoding: 'utf8' });

test('check exits non-zero on a tenancy failure', () => {
  const dir = sandbox();
  try {
    writeFileSync(join(dir, 'migrations', '0002_leaky.sql'), 'create table leaky (tenant_id text);');
    const r = run(dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /FAIL {2}tenancy\s*\nleaky: rls-disabled/);
  } finally { rmSync(dirname(dir), { recursive: true, force: true }); }
});

test('check runs nested acceptance tests and prints parity failures as typed verdicts only', () => {
  const dir = sandbox();
  try {
    mkdirSync(join(dir, 'test/acceptance/c1'), { recursive: true });
    writeFileSync(join(dir, 'test/acceptance/c1/a.test.js'), "import { test } from 'node:test'; test('s1', () => { throw new Error('acceptance-ran'); });");
    writeFileSync(join(dir, 'src/royalty.ts'), 'export const royalty = () => 0;\n');
    mkdirSync(join(dir, 'test/parity'));
    writeFileSync(join(dir, 'test/parity/p.test.ts'), `import { test } from 'node:test';
test('fixture R02: mismatch-rounding expected 1299 got 1300', () => { throw new Error('fixture R02: mismatch-rounding expected 1299'); });`);
    const r = run(dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /FAIL {2}tests[\s\S]*acceptance-ran/);
    assert.match(r.stdout, /FAIL {2}parity\s*\nfixture R02: mismatch-rounding\n/);
    assert.ok(!r.stdout.includes('1299'));
  } finally { rmSync(dirname(dir), { recursive: true, force: true }); }
});
