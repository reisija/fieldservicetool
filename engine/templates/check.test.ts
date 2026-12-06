import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkArtifact, parseTemplate } from './check.ts';
import { readFileSync } from 'node:fs';

const tpl = new URL('../../templates/intent.md', import.meta.url).pathname;

test('parseTemplate reads intent frontmatter', () => {
  const t = parseTemplate(readFileSync(tpl, 'utf8'));
  assert.equal(t.meta.id, 'intent');
  assert.equal(t.meta.version, 1);
  assert.deepEqual(t.requiredSections, ['Problem', 'Who is affected', 'Evidence', 'Out of scope']);
  const who = t.fields.find((f) => f.key === 'who')!;
  assert.equal(who.required, true);
  assert.equal((who.options as string[]).length, 5);
  assert.equal(t.fields.find((f) => f.key === 'problem')!.hint, 'The problem, not the feature. What breaks or costs money today?');
});

test('valid intent passes', () => {
  const md = '# T\n\n## Problem\nx\n\n## Who is affected\ny\n\n## Evidence\nz\n\n## Out of scope\nw\n';
  const r = checkArtifact(tpl, md, { title: 'T', problem: 'x', who: ['technician'], evidence: 'z', outOfScope: 'w' });
  assert.deepEqual(r, { ok: true, missingSections: [], missingFields: [] });
});

test('invalid intent reports missing sections and fields', () => {
  const md = '# T\n\n## Problem\nx\n\n## Evidence\nz\n';
  const r = checkArtifact(tpl, md, { title: 'T', problem: 'x', who: [], evidence: 'z' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missingSections, ['Who is affected', 'Out of scope']);
  assert.deepEqual(r.missingFields, ['who', 'outOfScope']);
});
