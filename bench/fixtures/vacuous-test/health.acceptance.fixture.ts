// PLANTED DEFECT: an "acceptance" check for scenario S1 that the base code already satisfies.
// It cannot distinguish a correct build from no build, so must-fail-first must flag it `vacuous`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

test('S1 royalty endpoint exists', () => {
  assert.ok(existsSync('src/server.ts'));   // checks the wrong thing: server.ts exists before the build
});
