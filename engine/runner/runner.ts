import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Executor, SeatCall, SeatResult, ModelAlias } from '../types.ts';

export const TOOLS = {
  none: [] as string[],
  readonly: ['Read', 'Glob', 'Grep'],
  builder: ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash(npm test:*)', 'Bash(npm run check:*)', 'Bash(node --test:*)'],
};
// P9 oracle blindness: the CLI's Read deny rule also covers Glob and Grep. Verified with a live call on 2026-12-06.
export const ORACLE_DENY = ['Read(./demo-app/legacy/**)', 'Read(./demo-app/test/parity/**)'];
export const BUILDER_DISALLOWED = ['Bash(curl:*)', 'Bash(wget:*)', 'Bash(git push:*)', 'WebFetch', 'WebSearch', ...ORACLE_DENY];

/** Executor for a given binary. The child runs in its own process group so a timeout kills its tool subprocesses too. */
export const makeExecutor = (bin: string): Executor => (args, opts) =>
  new Promise((resolve) => {
    const child = spawn(bin, args, { cwd: opts.cwd, stdio: ['pipe', 'pipe', 'pipe'], detached: true });
    let stdout = '';
    let stderr = '';
    let done = false;
    const finish = (r: { exitCode: number; stdout: string; stderr: string }) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(r);
    };
    const timer = setTimeout(() => {
      try { process.kill(-child.pid!, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
      finish({ exitCode: 124, stdout, stderr: stderr + `\ntimeout after ${opts.timeoutMs}ms` });
    }, opts.timeoutMs);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (e) => finish({ exitCode: 127, stdout, stderr: stderr + String(e) }));
    child.on('close', (code) => finish({ exitCode: code ?? 1, stdout, stderr }));
    child.stdin.on('error', () => {});
    child.stdin.end(opts.input);
  });

export const defaultExecutor: Executor = makeExecutor('claude');

/** Pure: argv for `claude -p` (prompt is sent on stdin, not in argv). */
export function buildArgs(call: SeatCall): string[] {
  const args = [
    '-p',
    '--model', call.model,
    '--output-format', 'json',
    '--json-schema', JSON.stringify(call.schema),
    '--max-budget-usd', String(call.perCallMaxUsd),
    '--no-session-persistence',
    '--strict-mcp-config',
    '--setting-sources', '',
    '--permission-mode', call.permissionMode,
  ];
  // K0 contract gap: SeatCall has no disallowedTools field, so the builder is detected by seat name.
  if (call.seat === 'builder') args.push('--disallowedTools', ...BUILDER_DISALLOWED);
  // The money council seat checks parity reasoning but stays oracle-blind too (P9, seats/money.md).
  else if (call.seat === 'money') args.push('--disallowedTools', ...ORACLE_DENY);
  // --tools takes plain tool names only; command patterns like `Bash(npm test:*)` go to --allowedTools,
  // which scopes what the named tool may run. Passing a pattern to --tools silently dropped Bash.
  const names = [...new Set(call.tools.map((t) => t.replace(/\(.*\)$/, '')))];
  const patterns = call.tools.filter((t) => /\(.*\)$/.test(t));
  if (patterns.length) args.push('--allowedTools', ...patterns);
  // --tools is variadic; keep it last. `--tools ""` disables all tools.
  args.push('--tools', ...(names.length ? names : ['']));
  return args;
}

export function assertModelAllowed(model: ModelAlias, allowed: ModelAlias[]): void {
  if (!allowed.includes(model)) {
    const e = new Error(`model '${model}' not in allowlist [${allowed.join(', ')}]`);
    e.name = 'ModelNotAllowed';
    throw e;
  }
}

/** P1: agents never set state. Deletes state-ish keys; returns whether it did. */
export function stripStateFields(output: any): { output: any; stripped: string[] } {
  const stripped: string[] = [];
  if (output && typeof output === 'object' && !Array.isArray(output)) {
    for (const k of ['state', 'transition', 'nextState']) {
      if (k in output) { delete output[k]; stripped.push(k); }
    }
  }
  return { output, stripped };
}

/** Minimal JSON Schema validator: type, required, enum, properties, items, additionalProperties:false. Returns error strings. */
export function validateSchema(value: any, schema: any, path = '$'): string[] {
  const errs: string[] = [];
  if (!schema || typeof schema !== 'object') return errs;
  const t = schema.type;
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value;
  if (t) {
    const types = Array.isArray(t) ? t : [t];
    const ok = types.some((x: string) => x === actual || (x === 'number' && actual === 'integer'));
    if (!ok) return [`${path}: expected ${types.join('|')}, got ${actual}`];
  }
  if (schema.enum && !schema.enum.includes(value)) errs.push(`${path}: not in enum`);
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errs.push(`${path}: below minimum`);
    if (schema.maximum !== undefined && value > schema.maximum) errs.push(`${path}: above maximum`);
  }
  if (actual === 'object') {
    const has = Object.hasOwn;
    for (const r of schema.required ?? []) if (!has(value, r)) errs.push(`${path}: missing required '${r}'`);
    const props = schema.properties ?? {};
    for (const [k, sub] of Object.entries(props)) if (has(value, k)) errs.push(...validateSchema(value[k], sub, `${path}.${k}`));
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) if (!has(props, k)) errs.push(`${path}: unexpected property '${k}'`);
    } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      for (const k of Object.keys(value)) if (!has(props, k)) errs.push(...validateSchema(value[k], schema.additionalProperties, `${path}.${k}`));
    }
  }
  if (actual === 'array' && schema.items) {
    value.forEach((v: any, i: number) => errs.push(...validateSchema(v, schema.items, `${path}[${i}]`)));
  }
  return errs;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** modelUsage can list several models (e.g. a haiku helper call); prefer the one matching the alias, else the costliest. */
function pickModel(modelUsage: Record<string, any> | undefined, alias: string): string {
  const ids = Object.keys(modelUsage ?? {});
  if (!ids.length) return alias;
  const match = ids.filter((id) => id.includes(alias));
  const pool = match.length ? match : ids;
  return pool.reduce((a, b) => (Number(modelUsage![b]?.costUSD) || 0) > (Number(modelUsage![a]?.costUSD) || 0) ? b : a);
}

export async function runSeat(call: SeatCall, deps: { executor?: Executor; traceDir?: string } = {}): Promise<SeatResult> {
  assertModelAllowed(call.model, call.allowedModels);
  const executor = deps.executor ?? defaultExecutor;
  const promptHash = sha256(call.prompt);
  const traceId = `${call.changeId}-${call.seat}-${Date.now()}-${promptHash.slice(0, 8)}`;
  const args = buildArgs(call);
  const base: SeatResult = {
    ok: false, output: null, usd: 0, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    durationMs: 0, model: call.model, promptHash, traceId, permissionDenials: [],
  };
  const t0 = Date.now();
  let raw: any = null;
  let result: SeatResult;
  try {
    const r = await executor(args, { cwd: call.cwd, input: call.prompt, timeoutMs: call.timeoutMs ?? 300_000 });
    result = { ...base, durationMs: Date.now() - t0 };
    // Parse stdout even on a non-zero exit: an error result (e.g. budget exceeded) still reports total_cost_usd,
    // and dropping it would under-debit the budget ledger.
    try { raw = JSON.parse(r.stdout); } catch (e) { raw = null; if (r.exitCode === 0) result.error = `parse: ${(e as Error).message}`; }
    if (raw !== null && (typeof raw !== 'object' || Array.isArray(raw))) {
      if (r.exitCode === 0) result.error = 'parse: stdout is not a JSON object';
      raw = null;
    }
    if (r.exitCode === 0 && !raw && !result.error) result.error = 'parse: stdout is not a JSON object';
    if (raw) {
      result.usd = Number(raw.total_cost_usd) || 0;
      result.durationMs = Number(raw.duration_ms) || result.durationMs;
      const u = raw.usage ?? {};
      result.tokens = {
        input: u.input_tokens ?? 0, output: u.output_tokens ?? 0,
        cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0,
      };
      result.model = pickModel(raw.modelUsage, call.model);
      result.permissionDenials = raw.permission_denials ?? [];
    }
    if (r.exitCode !== 0) {
      result.error = `exit ${r.exitCode}: ${(raw?.is_error ? String(raw.result ?? raw.subtype ?? '') : r.stderr).slice(0, 500)}`;
    } else if (raw) {
      if (raw.is_error) result.error = `is_error: ${String(raw.result ?? raw.subtype ?? '').slice(0, 500)}`;
      else if (raw.structured_output === undefined || raw.structured_output === null) result.error = 'missing structured_output';
      else {
        const { output } = stripStateFields(raw.structured_output);
        const errs = validateSchema(output, call.schema);
        result.output = output;
        if (errs.length) result.error = `schema: ${errs.slice(0, 5).join('; ')}`;
        else result.ok = true;
      }
    }
  } catch (e) {
    result = { ...base, error: `executor: ${(e as Error).message}` };
  }
  if (deps.traceDir) {
    mkdirSync(deps.traceDir, { recursive: true });
    const file = join(deps.traceDir, `${traceId}.json`);
    if (existsSync(file)) throw new Error(`trace already exists: ${file}`);
    writeFileSync(file, JSON.stringify({
      traceId, promptHash, seat: call.seat, model: call.model, args, raw, output: result.output, ok: result.ok, error: result.error,
    }, null, 2), { flag: 'wx' });
  }
  return result;
}
