import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GateDecision } from '../types.ts';
import { recordGate, transition } from '../engine.ts';
import { createChange, loadChange, readAudit, readTelemetry, saveChange, verifyAuditChain, workDir } from '../store/store.ts';
import { resolveProfile } from '../profiles/resolve.ts';
import { makeFakeExecutor } from './fake.ts';
import { FACTORY_HOME } from './stages.ts';
import { gateOwners, loadPeople, personHistory, scoreTwins, suggestTwins, twinBriefLines } from './twins.ts';
import type { Person } from './twins.ts';

const ENGINE = { kind: 'engine' } as const;
const gd = (gate: GateDecision['gate'], decision: GateDecision['decision'], approver: string, notes?: string): GateDecision =>
  ({ gate, decision, approver, ts: new Date().toISOString(), ...(notes ? { notes } : {}) });
const toG1 = (root: string, id: string, labels: string[] = ['tenancy']) => {
  createChange(root, { id, title: `Change ${id}`, target: 'demo-app', profile: resolveProfile(FACTORY_HOME, 'standard'), labels });
  writeFileSync(join(workDir(root, id), 'intent.md'), `# ${id}\n`);
  transition(root, id, 'submit', { actor: ENGINE });
  transition(root, id, 'triage_done', { actor: ENGINE });
};
const deps = (root: string, executor: any) => ({ home: FACTORY_HOME, executor, intentPath: join(workDir(root, 'c2'), 'intent.md'), prior: [] });
const people = loadPeople(FACTORY_HOME);
const alex = people.find((p) => p.id === 'alex-ze-pm')!;

test('org chart: 10 people, only Alex is real, SWEs have no twin consent', () => {
  assert.equal(people.length, 10);
  assert.deepEqual(people.filter((p) => !p.synthetic).map((p) => p.id), ['alex-ze-pm']);
  assert.ok(people.filter((p) => p.role === 'swe').every((p) => !p.twin.consent));
});

test('gate owners: target owner plus label owners for that gate', () => {
  const ids = (g: any, labels: string[]) => gateOwners(people, { target: 'demo-app', labels }, g).map((p) => p.id).sort();
  assert.deepEqual(ids('G4', ['tenancy']), ['alex-ze-pm', 'casey-ciso']);
  assert.deepEqual(ids('G1', ['money']), ['alex-ze-pm', 'morgan-head-of-product']);
  assert.deepEqual(ids('G2', []), ['alex-ze-pm', 'taylor-em-product']);
});

test('history matches aliases across changes (PM-ABC is Alex)', () => {
  const root = mkdtempSync(join(tmpdir(), 'its-twin-'));
  toG1(root, 'c1');
  recordGate(root, 'c1', gd('G1', 'approve', 'PM-ABC', 'Scope OK for now'));
  const h = personHistory(root, alex);
  assert.equal(h.length, 1);
  assert.equal(h[0].notes, 'Scope OK for now');
});

test('suggestTwins: calls only owners with history and consent, writes advice, never moves state (P28)', async () => {
  const root = mkdtempSync(join(tmpdir(), 'its-twin-'));
  toG1(root, 'c1');
  recordGate(root, 'c1', gd('G1', 'approve', 'Alex ze PM', 'fine'));
  toG1(root, 'c2');
  const fake = makeFakeExecutor({ twin: () => ({ usd: 0.2, output: { predictedDecision: 'approve', choices: [], rationale: 'Approved c1 quickly', confidence: 0.4, basedOn: ['c1 G1'], caveats: [] } }) });
  const t = await suggestTwins(root, 'c2', deps(root, fake.executor));
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0].seat, 'twin');
  assert.match(fake.calls[0].prompt, /c1 "Change c1" \[tenancy\] G1 Framing: approve notes="fine"/);
  const byId = Object.fromEntries(t!.entries.map((e) => [e.personId, e.status]));
  assert.deepEqual(byId, { 'alex-ze-pm': 'suggested' });
  const c = loadChange(root, 'c2');
  assert.equal(c.state, 'G1_framing');
  assert.equal(c.budget.spentUsd, 0.2);
  assert.ok(existsSync(join(workDir(root, 'c2'), 'twins', 'G1-1.json')));
  assert.equal(readAudit(root, 'c2').filter((a) => a.type === 'twin.suggested').length, 1);
  assert.equal(verifyAuditChain(root, 'c2').ok, true);
  // idempotent per gate visit
  await suggestTwins(root, 'c2', deps(root, fake.executor));
  assert.equal(fake.calls.length, 1);
  const brief = twinBriefLines(t, gateOwners(people, c, 'G1')).join('\n');
  assert.match(brief, /we think Alex ze PM's twin would say approve, confidence 0\.40/);
  assert.match(brief, /twins advise, never decide \(P28\)/);
  // the human decides; the twin is scored, not applied
  const r = recordGate(root, 'c2', gd('G1', 'reject', 'Alex ze PM'));
  assert.equal(r.ok, true, JSON.stringify(r.violations));
  scoreTwins(root, 'c2', gd('G1', 'reject', 'Alex ze PM'));
  const ag = readTelemetry(root, 'c2').filter((e) => e.name === 'twin.agreement');
  assert.equal(ag.length, 1);
  assert.equal(ag[0].props.matched, false);
  assert.equal(loadChange(root, 'c2').state, 'rejected');
});

test('suggestTwins: no history -> listed without a call; no consent -> no twin', async () => {
  const root = mkdtempSync(join(tmpdir(), 'its-twin-'));
  toG1(root, 'c2');
  const fake = makeFakeExecutor();
  const pp: Person[] = [
    { ...alex, id: 'a' },
    { ...alex, id: 'b', name: 'B', aliases: [], twin: { consent: false } },
  ];
  const t = await suggestTwins(root, 'c2', { ...deps(root, fake.executor), people: pp });
  assert.equal(fake.calls.length, 0);
  assert.deepEqual(t!.entries.map((e) => e.status), ['no-history', 'no-consent']);
});

test('suggestTwins: skipped, not blocked, when a call would cross the pause threshold', async () => {
  const root = mkdtempSync(join(tmpdir(), 'its-twin-'));
  toG1(root, 'c1');
  recordGate(root, 'c1', gd('G1', 'approve', 'Alex ze PM'));
  toG1(root, 'c2');
  const c = loadChange(root, 'c2');
  saveChange(root, { ...c, budget: { ...c.budget, spentUsd: c.profile.budget.maxUsd * 0.79 } });
  const fake = makeFakeExecutor();
  const t = await suggestTwins(root, 'c2', deps(root, fake.executor));
  assert.equal(fake.calls.length, 0);
  assert.equal(t!.entries.find((e) => e.personId === 'alex-ze-pm')!.status, 'skipped');
  assert.equal(loadChange(root, 'c2').state, 'G1_framing');
});

test('P28: a twin can never record a gate decision', () => {
  const root = mkdtempSync(join(tmpdir(), 'its-twin-'));
  toG1(root, 'c1');
  const r = recordGate(root, 'c1', gd('G1', 'approve', 'twin:alex-ze-pm'));
  assert.equal(r.ok, false);
  assert.equal(r.violations[0].rule, 'P28');
  assert.equal(loadChange(root, 'c1').state, 'G1_framing');
  assert.equal(existsSync(join(workDir(root, 'c1'), 'gates', 'G1.json')), false);
});
