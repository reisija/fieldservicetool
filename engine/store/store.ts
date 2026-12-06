// File stores under <root>/work/<id>/ (doc 14 §8): state.json, audit.jsonl, telemetry.jsonl, traces/, gates/.
import { createHash, randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Actor, AuditRecord, ChangeState, Complexity, GateDecision, Profile, Target, TelemetryEvent } from '../types.ts';
import { hardCeiling } from '../policies/policy.ts';

export const GENESIS_HASH = '0'.repeat(64);

export const workDir = (root: string, id: string) => join(root, 'work', id);
const statePath = (root: string, id: string) => join(workDir(root, id), 'state.json');
const auditPath = (root: string, id: string) => join(workDir(root, id), 'audit.jsonl');
const telemetryPath = (root: string, id: string) => join(workDir(root, id), 'telemetry.jsonl');

export function readJson<T = unknown>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export function readJsonl<T = unknown>(path: string): T[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T);
}

/** Atomic write: temp file in the same directory, then rename. */
export function writeJsonAtomic(path: string, obj: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n');
  renameSync(tmp, path);
}

export function actorLabel(a: Actor): string {
  return a.kind === 'engine' ? 'engine' : a.kind === 'human' ? `human:${a.name}` : `agent:${a.seat}`;
}

// ---------- change state ----------

export interface ChangeInit {
  id: string; title: string; target: Target; profile: Profile;
  labels?: string[]; complexity?: Complexity; factoryVersion?: string; actor?: Actor;
}

export function createChange(root: string, init: ChangeInit): ChangeState {
  if (existsSync(statePath(root, init.id))) throw new Error(`change '${init.id}' already exists`);
  const now = new Date().toISOString();
  const change: ChangeState = {
    id: init.id, title: init.title, target: init.target, state: 'draft',
    labels: [...new Set(init.labels ?? [])], ...(init.complexity ? { complexity: init.complexity } : {}),
    profile: init.profile, factoryVersion: init.factoryVersion ?? 'v0',
    loops: { spec: 0, build: 0, review: 0 },
    budget: { spentUsd: 0, hardCeilingUsd: hardCeiling(init.profile.budget.maxUsd) },
    artifacts: {}, createdAt: now, updatedAt: now,
  };
  writeJsonAtomic(statePath(root, change.id), change);
  appendAudit(root, change.id, { type: 'created', actor: init.actor ?? { kind: 'engine' }, data: { profile: change.profile.id, labels: change.labels, target: change.target } });
  return change;
}

export function loadChange(root: string, id: string): ChangeState {
  return readJson<ChangeState>(statePath(root, id));
}

export function saveChange(root: string, change: ChangeState): ChangeState {
  const saved = { ...change, updatedAt: new Date().toISOString() };
  writeJsonAtomic(statePath(root, change.id), saved);
  return saved;
}

// ---------- audit (append-only, hash-chained) ----------

/** JSON with recursively sorted object keys. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

export function hashRecord(rec: Omit<AuditRecord, 'hash'> | AuditRecord): string {
  const { hash: _omit, ...rest } = rec as AuditRecord;
  return createHash('sha256').update(canonicalJson(rest)).digest('hex');
}

export type AuditInput = Pick<AuditRecord, 'type' | 'actor' | 'data'> & { ts?: string };

export function appendAudit(root: string, id: string, input: AuditInput): AuditRecord {
  const path = auditPath(root, id);
  const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean) : [];
  const prevHash = lines.length ? (JSON.parse(lines[lines.length - 1]) as AuditRecord).hash : GENESIS_HASH;
  const base = { ts: input.ts ?? new Date().toISOString(), changeId: id, type: input.type, actor: input.actor, data: input.data, prevHash };
  const rec: AuditRecord = { ...base, hash: hashRecord(base) };
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, JSON.stringify(rec) + '\n');
  return rec;
}

export function readAudit(root: string, id: string): AuditRecord[] {
  return readJsonl<AuditRecord>(auditPath(root, id));
}

/** brokenAt is the 0-based line index of the first record that fails. */
export function verifyAuditChain(root: string, id: string): { ok: boolean; brokenAt?: number } {
  const path = auditPath(root, id);
  if (!existsSync(path)) return { ok: true };
  const lines = readFileSync(path, 'utf8').split('\n').filter(Boolean);
  let prev = GENESIS_HASH;
  for (let i = 0; i < lines.length; i++) {
    let rec: AuditRecord;
    try { rec = JSON.parse(lines[i]); } catch { return { ok: false, brokenAt: i }; }
    if (rec.prevHash !== prev || rec.hash !== hashRecord(rec)) return { ok: false, brokenAt: i };
    prev = rec.hash;
  }
  return { ok: true };
}

// ---------- telemetry ----------

export type TelemetryInput = Pick<TelemetryEvent, 'name'> & Partial<Omit<TelemetryEvent, 'name'>>;

export function appendTelemetry(root: string, id: string, ev: TelemetryInput, change?: ChangeState): TelemetryEvent {
  const full: TelemetryEvent = {
    ts: ev.ts ?? new Date().toISOString(), name: ev.name, change_id: id,
    profile: ev.profile ?? change?.profile.id ?? 'unknown', labels: ev.labels ?? change?.labels ?? [],
    state: ev.state ?? change?.state ?? 'draft', actor: ev.actor ?? 'engine', props: ev.props ?? {},
  };
  const path = telemetryPath(root, id);
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, JSON.stringify(full) + '\n');
  return full;
}

export function readTelemetry(root: string, id: string): TelemetryEvent[] {
  return readJsonl<TelemetryEvent>(telemetryPath(root, id));
}

// ---------- traces (write-once) ----------

export function writeTrace(root: string, id: string, traceId: string, obj: unknown): string {
  if (!/^[\w.-]+$/.test(traceId)) throw new Error(`invalid trace id '${traceId}'`);
  const path = join(workDir(root, id), 'traces', `${traceId}.json`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(obj, null, 2) + '\n', { flag: 'wx' });   // throws EEXIST on overwrite
  return path;
}

// ---------- gates ----------

/** Writes gates/G<n>.json, or G<n>-2.json, G<n>-3.json, ... when earlier decisions exist. */
export function writeGate(root: string, id: string, decision: GateDecision): string {
  const dir = join(workDir(root, id), 'gates');
  mkdirSync(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const path = join(dir, n === 1 ? `${decision.gate}.json` : `${decision.gate}-${n}.json`);
    try {
      writeFileSync(path, JSON.stringify(decision, null, 2) + '\n', { flag: 'wx' });
      return path;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
  }
}
