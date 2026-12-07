import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderSeatPrompt } from './render.ts';
import { SEAT_SCHEMAS } from './schemas.ts';
import { validateSchema } from '../engine/runner/runner.ts';

const root = new URL('..', import.meta.url).pathname;

test('every seat prompt exists, is <= 40 lines and renders', () => {
  for (const s of ['triage', 'pm', 'architect', 'skeptic', 'ux', 'analytics', 'nfr', 'money', 'privacy', 'security', 'spec-writer', 'builder', 'reviewer']) {
    assert.ok(readFileSync(`${root}seats/${s}.md`, 'utf8').split('\n').length <= 40);
    const out = renderSeatPrompt(root, s, { intent: 'I', context: 'C', priorArtifacts: 'P', workOrder: 'W' });
    assert.ok(!out.includes('{{'));
  }
});

test('renderSeatPrompt throws on missing var', () => {
  assert.throws(() => renderSeatPrompt(root, 'pm', { intent: 'I' }), /missing var 'context'/);
});

test('schemas accept abstain and valid triage', () => {
  const ok = { labels: ['money'], complexity: 'high', summary: 's', forecastUsd: { expected: 1, max: 2 } };
  assert.deepEqual(validateSchema(ok, SEAT_SCHEMAS.triage), []);
  assert.deepEqual(validateSchema({ ...ok, abstain: { reason: 'r', question: 'q' } }, SEAT_SCHEMAS.triage), []);
  assert.ok(validateSchema({ ...ok, labels: ['bogus'] }, SEAT_SCHEMAS.triage).length > 0);
});

test('builder handoff schema requires commands with exit codes (doc 14 §3)', () => {
  const ok = {
    summary: 's', filesChanged: ['a.ts'],
    handoff: { workOrders: [{ id: 'WO1', status: 'done' }], commands: [{ command: 'npm test', exitCode: 0 }],
      discovered: [], assumptions: [], procedure: 'followed', deviations: [], uncheckable: [] },
  };
  assert.deepEqual(validateSchema(ok, SEAT_SCHEMAS.builder), []);
  const bad = { ...ok, handoff: { ...ok.handoff, commands: [{ command: 'npm test' }] } };
  assert.ok(validateSchema(bad, SEAT_SCHEMAS.builder).some((e) => /exitCode/.test(e)));
});

test('triage labels enum matches templates/intent.md labels options', () => {
  const tpl = readFileSync(`${root}templates/intent.md`, 'utf8');
  const opts = tpl.match(/key: labels,.*options: \[([^\]]*)\]/)![1].split(',').map((s) => s.trim());
  const enumLabels = (SEAT_SCHEMAS.triage as any).properties.labels.items.enum;
  assert.deepEqual([...enumLabels].sort(), [...opts].sort());
});

test('spec-writer prompt states the OpenSpec 1.3 delta format', () => {
  const p = readFileSync(`${root}seats/spec-writer.md`, 'utf8');
  for (const s of ['## Why', '## What Changes', '## ADDED Requirements', '### Requirement:', 'SHALL', '#### Scenario:', '- **WHEN**', '- **THEN**']) {
    assert.ok(p.includes(s), s);
  }
});

test('every council seat in every profile preset has a prompt and the council schema', () => {
  for (const p of ['fast', 'standard', 'thorough']) {
    const prof = JSON.parse(readFileSync(`${root}profiles/${p}.json`, 'utf8'));
    for (const s of prof.council.seats) {
      const md = readFileSync(`${root}seats/${s}.md`, 'utf8');
      assert.match(md, /^# Seat: /, `${p}: ${s}`);
      assert.equal(SEAT_SCHEMAS[s], SEAT_SCHEMAS.pm, `${p}: ${s} uses the council schema`);
    }
  }
});

test('money seat forbids reading the legacy oracle (P9)', () => {
  const p = readFileSync(`${root}seats/money.md`, 'utf8');
  assert.match(p, /never open, read, grep, or quote `demo-app\/legacy\/`/);
});

test('synthesis agreed items carry origin (and costHint for added scope); spec readiness takes optional contractRisks', () => {
  const ok = { agreed: [{ text: 'a', origin: 'intent' }, { text: 'b', origin: 'added', costHint: '+1 table' }], open: [] };
  assert.deepEqual(validateSchema(ok, SEAT_SCHEMAS.synthesis), []);
  assert.ok(validateSchema({ agreed: ['plain'], open: [] }, SEAT_SCHEMAS.synthesis).length > 0);
  assert.ok(validateSchema({ agreed: [{ text: 'c', origin: 'council' }], open: [] }, SEAT_SCHEMAS.synthesis).length > 0);
  const r = (SEAT_SCHEMAS['spec-writer'] as any).properties.readiness;
  assert.deepEqual(validateSchema({ score: 80, gaps: [] }, r), []);
  assert.deepEqual(validateSchema({ score: 80, gaps: [], contractRisks: ['changes route set'] }, r), []);
  const p = readFileSync(`${root}seats/spec-writer.md`, 'utf8');
  for (const s of ['contractRisks', 'api.case', 'frozen acceptance tests']) assert.ok(p.includes(s), s);
});
