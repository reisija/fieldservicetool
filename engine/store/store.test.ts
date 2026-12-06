import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  GENESIS_HASH, appendAudit, appendTelemetry, canonicalJson, createChange, loadChange, readAudit, readTelemetry,
  saveChange, verifyAuditChain, workDir, writeGate, writeTrace,
} from './store.ts';
import { resolveProfile } from '../profiles/resolve.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'its-store-'));
const ENGINE = { kind: 'engine' } as const;
const init = (id = 'c1') => ({ id, title: 'Test', target: 'demo-app' as const, profile: resolveProfile(ROOT, 'standard'), labels: ['money'] });

test('createChange writes state.json and a created audit record', () => {
  const root = tmp();
  const c = createChange(root, init());
  assert.equal(c.state, 'draft');
  assert.equal(c.budget.hardCeilingUsd, 12.5);
  assert.deepEqual(loadChange(root, 'c1'), c);
  const audit = readAudit(root, 'c1');
  assert.equal(audit.length, 1);
  assert.equal(audit[0].type, 'created');
  assert.equal(audit[0].prevHash, GENESIS_HASH);
  assert.throws(() => createChange(root, init()), /already exists/);
});

test('saveChange is atomic-rename and bumps updatedAt', async () => {
  const root = tmp();
  const c = createChange(root, init());
  await new Promise((r) => setTimeout(r, 5));
  const s = saveChange(root, { ...c, title: 'New' });
  assert.notEqual(s.updatedAt, c.updatedAt);
  assert.equal(loadChange(root, 'c1').title, 'New');
});

test('audit chain verifies and detects tampering of a middle line', () => {
  const root = tmp();
  createChange(root, init());
  for (let i = 0; i < 3; i++) appendAudit(root, 'c1', { type: 'transition', actor: ENGINE, data: { i } });
  assert.deepEqual(verifyAuditChain(root, 'c1'), { ok: true });
  const path = join(workDir(root, 'c1'), 'audit.jsonl');
  const lines = readFileSync(path, 'utf8').split('\n');
  lines[2] = lines[2].replace('"i":1', '"i":99');
  writeFileSync(path, lines.join('\n'));
  assert.deepEqual(verifyAuditChain(root, 'c1'), { ok: false, brokenAt: 2 });
});

test('audit chain detects a deleted line', () => {
  const root = tmp();
  createChange(root, init());
  for (let i = 0; i < 3; i++) appendAudit(root, 'c1', { type: 'transition', actor: ENGINE, data: { i } });
  const path = join(workDir(root, 'c1'), 'audit.jsonl');
  const lines = readFileSync(path, 'utf8').split('\n');
  lines.splice(1, 1);
  writeFileSync(path, lines.join('\n'));
  assert.equal(verifyAuditChain(root, 'c1').brokenAt, 1);
});

test('canonicalJson sorts keys recursively', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: [1, { z: 1, y: 2 }], c: null } }), '{"a":{"c":null,"d":[1,{"y":2,"z":1}]},"b":1}');
});

test('appendTelemetry fills fields from change', () => {
  const root = tmp();
  const c = createChange(root, init());
  appendTelemetry(root, 'c1', { name: 'change.created' }, c);
  const [ev] = readTelemetry(root, 'c1');
  assert.equal(ev.profile, 'standard');
  assert.deepEqual(ev.labels, ['money']);
  assert.equal(ev.state, 'draft');
});

test('writeTrace is write-once', () => {
  const root = tmp();
  const p = writeTrace(root, 'c1', 'call-1', { a: 1 });
  assert.ok(existsSync(p));
  assert.throws(() => writeTrace(root, 'c1', 'call-1', { a: 2 }), /EEXIST/);
  assert.throws(() => writeTrace(root, 'c1', '../x', {}));
  assert.equal(JSON.parse(readFileSync(p, 'utf8')).a, 1);
});

test('writeGate appends an index for repeated decisions', () => {
  const root = tmp();
  const d = { gate: 'G3' as const, decision: 'revise' as const, approver: 'pat', ts: 'x' };
  assert.match(writeGate(root, 'c1', d), /gates\/G3\.json$/);
  assert.match(writeGate(root, 'c1', d), /gates\/G3-2\.json$/);
  assert.match(writeGate(root, 'c1', d), /gates\/G3-3\.json$/);
});
