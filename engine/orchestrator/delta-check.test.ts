import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deltaGaps } from './delta-check.ts';

const repo = mkdtempSync(join(tmpdir(), 'its-delta-'));
mkdirSync(join(repo, 'openspec/specs/app-shell'), { recursive: true });
writeFileSync(join(repo, 'openspec/specs/app-shell/spec.md'), '# app-shell\n\n### Requirement: Shell page at root\nThe server SHALL ...\n');

test('MODIFIED of a missing requirement is a gap (the A10 archive failure)', () => {
  const g = deltaGaps(repo, 'app-shell', '## MODIFIED Requirements\n\n### Requirement: Shell nav links to Locations\nThe shell SHALL ...\n');
  assert.equal(g.length, 1);
  assert.match(g[0], /MODIFIED requirement 'Shell nav links to Locations' does not exist/);
});

test('MODIFIED of an existing requirement and ADDED of a new one pass', () => {
  assert.deepEqual(deltaGaps(repo, 'app-shell', '## MODIFIED Requirements\n### Requirement: Shell page at root\nx SHALL y\n\n## ADDED Requirements\n### Requirement: Shell nav links to Locations\nx SHALL y\n'), []);
});

test('ADDED of an existing requirement and REMOVED of a missing one are gaps; a new capability can only ADD', () => {
  assert.equal(deltaGaps(repo, 'app-shell', '## ADDED Requirements\n### Requirement: Shell page at root\nx SHALL y\n').length, 1);
  assert.equal(deltaGaps(repo, 'app-shell', '## REMOVED Requirements\n### Requirement: Nope\n').length, 1);
  assert.deepEqual(deltaGaps(repo, 'brand-new', '## ADDED Requirements\n### Requirement: A\nx SHALL y\n'), []);
  assert.equal(deltaGaps(repo, 'brand-new', '## MODIFIED Requirements\n### Requirement: A\nx SHALL y\n').length, 1);
});
