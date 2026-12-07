// Acceptance check (protected after G3, P10/P16). Scenario: Badge colors use tokens and color-mix tints
// Requested path: demo-app/test/acceptance/add-app-shell-page.9.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');

test('badge states use tokens and color-mix tints', () => {
  const html = readFileSync(join(ROOT, 'src/web/index.html'), 'utf8');
  const style = html.match(/<style>([\s\S]*?)<\/style>/)![1];
  assert.ok(style.includes('color-mix(in srgb, var(--color-success) 12%, transparent)'));
  assert.ok(style.includes('color-mix(in srgb, var(--color-danger) 12%, transparent)'));
  const unknown = style.match(/\[data-state="unknown"\][^{]*\{([^}]*)\}/);
  assert.ok(unknown, 'no [data-state="unknown"] rule');
  for (const t of ['var(--color-text-secondary)', 'var(--color-surface)', 'var(--color-border)']) {
    assert.ok(unknown[1].includes(t), `unknown rule missing ${t}`);
  }
});

