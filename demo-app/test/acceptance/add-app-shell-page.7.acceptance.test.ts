// Acceptance check (protected after G3, P10/P16). Scenario: All tokens defined in both themes
// Requested path: demo-app/test/acceptance/add-app-shell-page.7.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');
const TOKENS: Record<string, [string, string]> = {
  '--color-brand-primary': ['#334155', '#CBD5E1'],
  '--color-brand-on-primary': ['#FFFFFF', '#0F141A'],
  '--color-brand-accent': ['#4338CA', '#A5B4FC'],
  '--color-bg': ['#FFFFFF', '#0F141A'],
  '--color-surface': ['#F8FAFC', '#1A222C'],
  '--color-border': ['#CBD5E1', '#334155'],
  '--color-text': ['#0F172A', '#F1F5F9'],
  '--color-text-secondary': ['#475569', '#94A3B8'],
  '--color-success': ['#15803D', '#4ADE80'],
  '--color-warning': ['#B45309', '#FBBF24'],
  '--color-danger': ['#B91C1C', '#F87171'],
  '--color-info': ['#1D4ED8', '#93C5FD'],
};

function decls(block: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const d of block.matchAll(/(--[a-z-]+)\s*:\s*([^;]+);/g)) m.set(d[1], d[2].trim().toUpperCase());
  return m;
}

test('all 12 DESIGN.md@1 tokens defined in light and dark :root', () => {
  const html = readFileSync(join(ROOT, 'src/web/index.html'), 'utf8');
  const style = html.match(/<style>([\s\S]*?)<\/style>/)![1];
  const dark = style.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]*)\}\s*\}/);
  assert.ok(dark, 'dark :root block missing');
  const withoutDark = style.replace(dark[0], '');
  const light = withoutDark.match(/:root\s*\{([^}]*)\}/);
  assert.ok(light, 'light :root block missing');
  const L = decls(light[1]);
  const D = decls(dark[1]);
  for (const [name, [lv, dv]] of Object.entries(TOKENS)) {
    assert.equal(L.get(name), lv, `light ${name}`);
    assert.equal(D.get(name), dv, `dark ${name}`);
  }
});

