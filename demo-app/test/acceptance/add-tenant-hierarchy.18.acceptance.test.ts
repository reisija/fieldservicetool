// Acceptance check (protected after G3, P10/P16). Scenario: Static scan finds no offenders
// Requested path: demo-app/test/acceptance/tenancy-no-raw-db.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const PATTERN = /\bdb\.(query|exec|transaction)\s*[(<]|\bdb\.sql\b/;
// Allowances by file + exact trimmed line text, never by glob.
const ALLOW: Record<string, string[]> = {
  'db.ts': [
    'await db.exec(',
    "(await db.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name),",
    'await db.transaction(async (tx) => {',
    'return db.transaction(async (tx) => {',
  ],
  'server.ts': ["await db.query('select 1');"],
};

test('no raw db access outside withTenant under demo-app/src', () => {
  const routesFile = join(SRC, 'tenancy', 'routes.ts');
  assert.ok(existsSync(routesFile), 'src/tenancy/routes.ts exists');
  const tenancyText = readdirSync(join(SRC, 'tenancy'), { recursive: true })
    .map(String).filter((f) => f.endsWith('.ts'))
    .map((f) => readFileSync(join(SRC, 'tenancy', f), 'utf8')).join('\n');
  assert.ok(tenancyText.includes('withTenant('), 'tenancy module calls withTenant');
  const files = readdirSync(SRC, { recursive: true }).map(String).filter((f) => f.endsWith('.ts'));
  assert.ok(files.some((f) => f.replaceAll('\\', '/') === 'tenancy/routes.ts'));
  const offenders: string[] = [];
  for (const f of files) {
    const rel = f.replaceAll('\\', '/');
    const lines = readFileSync(join(SRC, f), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (PATTERN.test(line) && !(ALLOW[rel] ?? []).includes(line.trim())) offenders.push(`src/${rel}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(offenders, []);
});

