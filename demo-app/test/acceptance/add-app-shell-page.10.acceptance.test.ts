// Acceptance check (protected after G3, P10/P16). Scenario: Static 360px proxy holds
// Requested path: demo-app/test/acceptance/add-app-shell-page.10.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');

test('360px static proxy: border-box, overflow-wrap, no wide fixed widths', () => {
  const html = readFileSync(join(ROOT, 'src/web/index.html'), 'utf8');
  const style = html.match(/<style>([\s\S]*?)<\/style>/)![1];
  assert.ok(style.includes('box-sizing: border-box'));
  assert.ok(style.includes('overflow-wrap: anywhere'));
  for (const m of style.matchAll(/(?:^|[;{\s])(?:min-)?width\s*:\s*(\d+(?:\.\d+)?)px/g)) {
    assert.ok(Number(m[1]) <= 360, `width ${m[1]}px exceeds 360`);
  }
});

