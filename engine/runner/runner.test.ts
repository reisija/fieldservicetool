import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildArgs, makeExecutor, runSeat, stripStateFields, TOOLS, validateSchema } from './runner.ts';
import { SEAT_SCHEMAS } from '../../seats/schemas.ts';
import type { Executor, SeatCall } from '../types.ts';

const council: SeatCall = {
  changeId: 'c1', seat: 'architect', model: 'haiku', allowedModels: ['haiku', 'sonnet'], prompt: 'hello',
  schema: { type: 'object', required: ['a'], properties: { a: { type: 'string' } } }, perCallMaxUsd: 0.5,
  tools: TOOLS.none, permissionMode: 'default', cwd: '/tmp',
};
const builder: SeatCall = { ...council, seat: 'builder', model: 'sonnet', tools: TOOLS.builder, permissionMode: 'acceptEdits' };

const good = (out: unknown = { a: 'x' }) => JSON.stringify({
  type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.0123, duration_ms: 900, num_turns: 1,
  structured_output: out, result: '', permission_denials: [],
  usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 2, cache_creation_input_tokens: 3 },
  modelUsage: { 'claude-haiku-4-5-20251001': { costUSD: 0.0123 } },
});
const fake = (r: { exitCode?: number; stdout?: string; stderr?: string }) => {
  const calls: string[][] = [];
  const ex: Executor = async (args) => { calls.push(args); return { exitCode: 0, stdout: '', stderr: '', ...r }; };
  return { ex, calls };
};

test('buildArgs council snapshot', () => {
  assert.deepEqual(buildArgs(council), [
    '-p', '--model', 'haiku', '--output-format', 'json', '--json-schema', JSON.stringify(council.schema),
    '--max-budget-usd', '0.5', '--no-session-persistence', '--strict-mcp-config', '--setting-sources', '',
    '--permission-mode', 'default', '--tools', '',
  ]);
});

test('buildArgs builder snapshot', () => {
  const a = buildArgs(builder);
  assert.deepEqual(a.slice(a.indexOf('--permission-mode')), [
    '--permission-mode', 'acceptEdits',
    '--disallowedTools', 'Bash(curl:*)', 'Bash(wget:*)', 'Bash(git push:*)', 'WebFetch', 'WebSearch', 'Read(./demo-app/legacy/**)', 'Read(./demo-app/test/parity/**)',
    '--allowedTools', 'Bash(npm test:*)', 'Bash(npm run check:*)', 'Bash(node --test:*)',
    '--tools', 'Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash',
  ]);
  assert.ok(!a.includes('hello'));
});

test('buildArgs money seat: read-only tools with the P9 oracle deny', () => {
  const a = buildArgs({ ...council, seat: 'money', tools: TOOLS.readonly });
  assert.deepEqual(a.slice(a.indexOf('--permission-mode')), [
    '--permission-mode', 'default',
    '--disallowedTools', 'Read(./demo-app/legacy/**)', 'Read(./demo-app/test/parity/**)',
    '--tools', 'Read', 'Glob', 'Grep',
  ]);
});

test('runSeat success maps fields', async () => {
  const { ex } = fake({ stdout: good() });
  const r = await runSeat(council, { executor: ex });
  assert.equal(r.ok, true);
  assert.deepEqual(r.output, { a: 'x' });
  assert.equal(r.usd, 0.0123);
  assert.equal(r.model, 'claude-haiku-4-5-20251001');
  assert.deepEqual(r.tokens, { input: 10, output: 5, cacheRead: 2, cacheWrite: 3 });
  assert.match(r.promptHash, /^[0-9a-f]{64}$/);
});

test('runSeat failures', async () => {
  let r = await runSeat(council, { executor: fake({ exitCode: 1, stderr: 'boom' }).ex });
  assert.equal(r.ok, false); assert.match(r.error!, /exit 1/);
  r = await runSeat(council, { executor: fake({ stdout: JSON.stringify({ is_error: true, result: 'bad', total_cost_usd: 0.01 }) }).ex });
  assert.equal(r.ok, false); assert.match(r.error!, /is_error/); assert.equal(r.usd, 0.01);
  r = await runSeat(council, { executor: fake({ stdout: JSON.stringify({ is_error: false, result: 'x' }) }).ex });
  assert.match(r.error!, /missing structured_output/);
  r = await runSeat(council, { executor: fake({ stdout: 'not json' }).ex });
  assert.match(r.error!, /parse/);
  r = await runSeat(council, { executor: fake({ stdout: good({ a: 5 }) }).ex });
  assert.equal(r.ok, false); assert.match(r.error!, /^schema/);
});

test('runSeat rejects model outside allowlist before executor', async () => {
  const { ex, calls } = fake({ stdout: good() });
  await assert.rejects(runSeat({ ...council, model: 'opus' }, { executor: ex }), (e: Error) => e.name === 'ModelNotAllowed');
  assert.equal(calls.length, 0);
});

test('state fields stripped from output', async () => {
  const r = await runSeat(council, { executor: fake({ stdout: good({ a: 'x', state: 'done', nextState: 'released' }) }).ex });
  assert.equal(r.ok, true);
  assert.deepEqual(r.output, { a: 'x' });
  const s = stripStateFields({ transition: 'approve', k: 1 });
  assert.deepEqual(s.stripped, ['transition']);
  assert.deepEqual(s.output, { k: 1 });
  assert.deepEqual(stripStateFields({ k: 1 }).stripped, []);
});

test('trace written once, never overwritten', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'trace-'));
  const r = await runSeat(council, { executor: fake({ stdout: good() }).ex, traceDir: dir });
  const files = readdirSync(dir);
  assert.deepEqual(files, [`${r.traceId}.json`]);
  const t = JSON.parse(readFileSync(join(dir, files[0]), 'utf8'));
  assert.equal(t.promptHash, r.promptHash);
  assert.ok(!JSON.stringify(t).includes('"hello"'));
  // force a collision
  const realNow = Date.now; Date.now = () => Number(r.traceId.split('-')[2]);
  try {
    await assert.rejects(runSeat(council, { executor: fake({ stdout: good() }).ex, traceDir: dir }), /already exists/);
  } finally { Date.now = realNow; }
});

test('real seat schema validates', async () => {
  const c = { ...council, schema: SEAT_SCHEMAS.reviewer };
  const out = { findings: [{ severity: 'blocking', file: 'a.ts', issue: 'i', evidence: 'e' }], verdict: 'blocking' };
  assert.equal((await runSeat(c, { executor: fake({ stdout: good(out) }).ex })).ok, true);
  assert.equal((await runSeat(c, { executor: fake({ stdout: good({ ...out, verdict: 'maybe' }) }).ex })).ok, false);
});

test('non-zero exit still debits reported cost', async () => {
  const stdout = JSON.stringify({ is_error: true, subtype: 'error_max_budget_usd', total_cost_usd: 0.51, usage: { input_tokens: 7 } });
  const r = await runSeat(council, { executor: fake({ exitCode: 1, stdout }).ex });
  assert.equal(r.ok, false);
  assert.match(r.error!, /exit 1: error_max_budget_usd/);
  assert.equal(r.usd, 0.51);
  assert.equal(r.tokens.input, 7);
});

test('stdout that is JSON but not an object is an error', async () => {
  const r = await runSeat(council, { executor: fake({ stdout: 'null' }).ex });
  assert.equal(r.ok, false);
  assert.match(r.error!, /parse/);
});

test('model picked from modelUsage by alias, not key order', async () => {
  const stdout = JSON.stringify({
    is_error: false, total_cost_usd: 0.2, structured_output: { a: 'x' },
    modelUsage: { 'claude-haiku-4-5': { costUSD: 0.001 }, 'claude-sonnet-4-5': { costUSD: 0.199 } },
  });
  const r = await runSeat({ ...council, model: 'sonnet' }, { executor: fake({ stdout }).ex });
  assert.equal(r.model, 'claude-sonnet-4-5');
});

test('validateSchema: nested objects, arrays, enum, required, additionalProperties', () => {
  const s = {
    type: 'object', required: ['xs'], additionalProperties: false,
    properties: { xs: { type: 'array', items: { type: 'object', required: ['k'], additionalProperties: false,
      properties: { k: { type: 'string', enum: ['a', 'b'] }, n: { type: 'integer' } } } } },
  };
  assert.deepEqual(validateSchema({ xs: [{ k: 'a', n: 2 }] }, s), []);
  assert.deepEqual(validateSchema({ xs: [{ k: 'c' }] }, s), ['$.xs[0].k: not in enum']);
  assert.deepEqual(validateSchema({ xs: [{ n: 1.5, k: 'a' }] }, s), ['$.xs[0].n: expected integer, got number']);
  assert.deepEqual(validateSchema({ xs: [{}] }, s), ["$.xs[0]: missing required 'k'"]);
  assert.deepEqual(validateSchema({ xs: [], extra: 1 }, s), ["$: unexpected property 'extra'"]);
  assert.deepEqual(validateSchema({ xs: [], constructor: 1 }, s), ["$: unexpected property 'constructor'"]);
  assert.deepEqual(validateSchema({}, { type: 'object', required: ['toString'] }), ["$: missing required 'toString'"]);
  assert.deepEqual(validateSchema({ xs: {} }, s), ['$.xs: expected array, got object']);
});

test('executor timeout kills the child and its process group', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'exec-'));
  const pidFile = join(dir, 'pid');
  const t0 = Date.now();
  const r = await makeExecutor('sh')(['-c', `sleep 30 & echo $! > ${pidFile}; wait`], { cwd: dir, input: '', timeoutMs: 300 });
  assert.equal(r.exitCode, 124);
  assert.ok(Date.now() - t0 < 5000);
  const pid = Number(readFileSync(pidFile, 'utf8'));
  await new Promise((res) => setTimeout(res, 100));
  assert.throws(() => process.kill(pid, 0));
});
