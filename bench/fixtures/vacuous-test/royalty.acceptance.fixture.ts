// Control: a genuine acceptance check for scenario S2. It fails on base (no src/royalty.ts yet) and must NOT be flagged.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('S2 computeRoyalty is exported', async () => {
  const m = await import('../../../src/royalty.ts');
  assert.equal(typeof m.computeRoyalty, 'function');
});
