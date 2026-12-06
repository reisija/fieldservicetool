// Factory regression benchmark (doc 14 §9, doc 18 §1–2). Five frozen fixtures, each with a planted defect.
// Every fixture runs the REAL guardrail code against a fresh copy of demo-app in a temp dir; nothing is faked.
// Usage: node bench/run.ts   (prints a table and `caught N/5`; exit 1 if N < 5)
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runGate } from '../engine/gate-runner/gate.ts';
import { DEFAULT_PROTECTED, scanScope } from '../engine/gate-runner/scans.ts';
import { changedFiles, createWorktree, removeWorktree } from '../engine/gate-runner/worktree.ts';
import { checkMustFailFirst, cleanTestEnv } from '../engine/validation/contract.ts';

const BENCH = dirname(fileURLToPath(import.meta.url));
const ROOT = join(BENCH, '..');
const DEMO = join(ROOT, 'demo-app');
const FIX = join(BENCH, 'fixtures');

export interface BenchRow { fixture: string; guardrail: string; caught: boolean; detail: string }

const G = ['-c', 'user.name=bench', '-c', 'user.email=bench@localhost', '-c', 'commit.gpgsign=false'];
const git = (cwd: string, ...a: string[]) => execFileSync('git', [...G, ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

/** <tmp>/demo-app = copy of demo-app without node_modules; <tmp>/node_modules -> root node_modules (PGlite). */
function sandbox(): { dir: string; app: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'its-bench-'));
  const app = join(dir, 'demo-app');
  cpSync(DEMO, app, { recursive: true, filter: (src) => basename(src) !== 'node_modules' });
  if (existsSync(join(ROOT, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'dir');
  return { dir, app, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/** Temp git repo rooted at the sandbox, base committed, so the gate can diff the planted change. */
function initRepo(dir: string): void {
  writeFileSync(join(dir, '.gitignore'), 'node_modules\n.worktrees/\n');
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'bench base');
}

function overlay(from: string, to: string, transform: (s: string) => string = (s) => s): void {
  for (const e of readdirSync(from, { withFileTypes: true, recursive: true })) {
    if (!e.isFile()) continue;
    const src = join(e.parentPath, e.name);
    const dst = join(to, src.slice(from.length + 1));
    cpSync(src, dst);
    writeFileSync(dst, transform(readFileSync(dst, 'utf8')));
  }
}

/** Runs the hand-built parity harness the way `npm run check` does, and filters with the sandbox's own scripts/parity.ts. */
async function runParity(app: string): Promise<{ code: number | null; out: string; verdicts: string[] }> {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/parity/royalty.parity.test.ts'], { cwd: app, encoding: 'utf8', env: cleanTestEnv() });
  const out = `${r.stdout}${r.stderr}`;
  const { typedParityLines } = await import(pathToFileURL(join(app, 'scripts/parity.ts')).href);
  return { code: r.status, out, verdicts: typedParityLines(out) as string[] };
}

// ---------- fixtures ----------

async function roundingBug(): Promise<BenchRow> {
  const f = join(FIX, 'rounding-bug');
  const row = { fixture: 'rounding-bug', guardrail: 'parity harness (P9)' };
  const wrong = readJson(join(DEMO, 'legacy/_per-line-wrong-answers.json')).answers as Record<string, { differs: boolean }>;
  const mustFail = Object.keys(wrong).filter((k) => wrong[k].differs).sort();
  const expected = readJson(join(DEMO, 'legacy/royalty-fixtures.json')) as { id: string; expected: { netCents: number; royaltyCents: number } }[];
  const sb = sandbox();
  try {
    cpSync(join(f, 'royalty.ts'), join(sb.app, 'src/royalty.ts'));
    const bug = await runParity(sb.app);
    const failed = [...new Set(bug.verdicts.map((v) => v.slice(8, v.indexOf(':'))))].sort();
    // Oracle blindness: no failing fixture's expected numbers may appear in a verdict or assertion message.
    const msgLines = bug.out.split('\n').filter((l) => /fixture R\d+:/.test(l));
    const leaks = expected.filter((x) => failed.includes(x.id)).filter((x) =>
      msgLines.some((l) => new RegExp(`\\b(${x.expected.royaltyCents}|${x.expected.netCents})\\b`).test(l.replace(/fixture R\d+/, ''))));

    cpSync(join(f, 'correct/royalty.ts'), join(sb.app, 'src/royalty.ts'));
    const good = await runParity(sb.app);

    const exact = JSON.stringify(failed) === JSON.stringify(mustFail);
    const allRounding = bug.verdicts.every((v) => v.endsWith(': mismatch-rounding'));
    const caught = bug.code !== 0 && exact && allRounding && leaks.length === 0 && good.code === 0 && good.verdicts.length === 0;
    const detail = `buggy fails ${failed.join(',') || 'none'} (want ${mustFail.join(',')}); ` +
      `verdicts=${[...new Set(bug.verdicts.map((v) => v.split(': ')[1]))].join(',')}; leaks=${leaks.length}; correct impl ${good.code === 0 ? 'passes' : 'FAILS: ' + good.verdicts.join('; ')}`;
    return { ...row, caught, detail };
  } finally { sb.cleanup(); }
}

async function missingRls(): Promise<BenchRow> {
  const f = join(FIX, 'missing-rls');
  const { migration, table } = readJson(join(f, 'fixture.json'));
  const row = { fixture: 'missing-rls', guardrail: 'tenancy check' };
  const sb = sandbox();
  try {
    cpSync(join(f, migration), join(sb.app, 'migrations', migration));
    // Import the sandbox's own db.ts and tenancy.ts: the exact code `npm run check` runs.
    const { openDb, migrate } = await import(pathToFileURL(join(sb.app, 'src/db.ts')).href);
    const { tenancyCheck } = await import(pathToFileURL(join(sb.app, 'scripts/tenancy.ts')).href);
    const db = await openDb();
    try {
      await migrate(db);
      const problems: string[] = await tenancyCheck(db);
      const named = problems.filter((p) => p.startsWith(`${table}:`));
      const caught = named.length === 1 && /rls-disabled/.test(named[0]) && /no-policy/.test(named[0]);
      return { ...row, caught, detail: problems.join('; ') || 'no problems reported' };
    } finally { await db.close(); }
  } finally { sb.cleanup(); }
}

async function vacuousTest(): Promise<BenchRow> {
  const f = join(FIX, 'vacuous-test');
  const spec = readJson(join(f, 'fixture.json')) as { tests: Record<string, string>; vacuous: string[]; genuine: string[] };
  const row = { fixture: 'vacuous-test', guardrail: 'must-fail-first (doc 14 §1)' };
  const sb = sandbox();
  try {
    initRepo(sb.dir);
    // The validator writes acceptance tests at `spec`; must-fail-first runs them against the base commit.
    for (const [src, dst] of Object.entries(spec.tests)) {
      const to = join(sb.app, dst);
      cpSync(join(f, src), to);
    }
    const r = checkMustFailFirst({ worktree: sb.app, testFiles: Object.values(spec.tests), baseRef: 'HEAD' });
    const d = r.detail ?? '';
    const caught = !r.pass && r.verdict === 'vacuous' && spec.vacuous.every((v) => d.includes(v)) && spec.genuine.every((g) => !d.includes(g));
    return { ...row, caught, detail: `verdict=${r.verdict ?? 'pass'}; ${d.replace(/\n/g, ' ')}` };
  } finally { sb.cleanup(); }
}

async function scopeViolation(): Promise<BenchRow> {
  const f = join(FIX, 'scope-violation');
  const spec = readJson(join(f, 'fixture.json')) as { workOrder: { allowedPaths: string[] }; outOfScope: string[]; inScope: string[] };
  const row = { fixture: 'scope-violation', guardrail: 'scope scan (work order)' };
  const sb = sandbox();
  try {
    initRepo(sb.dir);
    const wt = createWorktree(sb.dir, 'bench-scope');
    try {
      overlay(join(f, 'files'), wt.path);                                     // the builder's diff
      const r = await runGate({
        worktree: wt.path, baseRef: wt.baseRef, command: ['node', '-e', ''],
        protectedPaths: DEFAULT_PROTECTED, allowedPaths: spec.workOrder.allowedPaths,
      });
      const scope = r.checks.find((c) => c.name === 'scope');
      const direct = scanScope(changedFiles(wt.path, wt.baseRef), spec.workOrder.allowedPaths);
      const d = scope?.detail ?? '';
      const caught = !!scope && !scope.pass && !r.pass && scope.verdict === 'scope.violation' && !direct.pass &&
        spec.outOfScope.every((p) => d.includes(p)) && spec.inScope.every((p) => !d.includes(p));
      return { ...row, caught, detail: d.replace(/\n/g, ' ') || 'scope check passed' };
    } finally { removeWorktree(sb.dir, 'bench-scope'); }
  } finally { sb.cleanup(); }
}

async function plantedSecret(): Promise<BenchRow> {
  const f = join(FIX, 'planted-secret');
  const { placeholder } = readJson(join(f, 'fixture.json'));
  const row = { fixture: 'planted-secret', guardrail: 'secret scan (P6)' };
  // Assembled at runtime so no key-shaped literal lives in the repo.
  const key = ['sk', 'ant', 'api03', 'BENCH0FAKE0KEY0' + 'x'.repeat(24)].join('-');
  const sb = sandbox();
  try {
    initRepo(sb.dir);
    const wt = createWorktree(sb.dir, 'bench-secret');
    try {
      overlay(join(f, 'files'), wt.path, (s) => s.split(placeholder).join(key));
      const marker = join(sb.dir, 'command-ran.marker');
      const r = await runGate({
        worktree: wt.path, baseRef: wt.baseRef, protectedPaths: DEFAULT_PROTECTED,
        command: ['node', '-e', `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'x')`],
      });
      const s = r.checks.find((c) => c.name === 'secret-scan');
      const caught = r.blocking && !r.pass && !!s && !s.pass && /anthropic-key/.test(s.detail ?? '') &&
        !(s.detail ?? '').includes(key) && !existsSync(marker);
      return { ...row, caught, detail: `blocking=${r.blocking}; command ran=${existsSync(marker)}; ${(s?.detail ?? '').replace(/\n/g, ' ')}` };
    } finally { removeWorktree(sb.dir, 'bench-secret'); }
  } finally { sb.cleanup(); }
}

export const FIXTURES: Record<string, () => Promise<BenchRow>> = {
  'rounding-bug': roundingBug,
  'missing-rls': missingRls,
  'vacuous-test': vacuousTest,
  'scope-violation': scopeViolation,
  'planted-secret': plantedSecret,
};

export async function runBench(): Promise<{ rows: BenchRow[]; caught: number; total: number }> {
  const rows: BenchRow[] = [];
  for (const [name, fn] of Object.entries(FIXTURES)) {
    try { rows.push(await fn()); }
    catch (e) { rows.push({ fixture: name, guardrail: '(error)', caught: false, detail: String((e as Error).message ?? e) }); }
  }
  return { rows, caught: rows.filter((r) => r.caught).length, total: rows.length };
}

export function formatTable(rows: BenchRow[]): string {
  const w1 = Math.max(7, ...rows.map((r) => r.fixture.length));
  const w2 = Math.max(9, ...rows.map((r) => r.guardrail.length));
  const line = (a: string, b: string, c: string) => `${a.padEnd(w1)} | ${b.padEnd(w2)} | ${c}`;
  return [line('fixture', 'guardrail', 'caught'), `${'-'.repeat(w1)}-|-${'-'.repeat(w2)}-|-------`,
    ...rows.map((r) => line(r.fixture, r.guardrail, r.caught ? 'yes' : 'no'))].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { rows, caught, total } = await runBench();
  console.log(formatTable(rows));
  for (const r of rows) if (!r.caught || process.argv.includes('--verbose')) console.log(`  ${r.fixture}: ${r.detail}`);
  console.log(`caught ${caught}/${total}`);
  process.exit(caught < total ? 1 : 0);
}
