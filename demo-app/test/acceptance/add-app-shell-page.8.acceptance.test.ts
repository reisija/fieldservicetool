// Acceptance check (protected after G3, P10/P16). Scenario: No hex outside token blocks
// Requested path: demo-app/test/acceptance/add-app-shell-page.8.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');

test('hex literals appear only inside the two token blocks', () => {
  const html = readFileSync(join(ROOT, 'src/web/index.html'), 'utf8');
  const style = html.match(/<style>([\s\S]*?)<\/style>/)![1];
  const dark = style.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{[^}]*\}\s*\}/);
  assert.ok(dark);
  let rest = style.replace(dark[0], '');
  const light = rest.match(/:root\s*\{[^}]*\}/);
  assert.ok(light);
  rest = rest.replace(light[0], '');
  assert.equal(rest.match(/#[0-9a-fA-F]{3,8}\b/g), null);
});

