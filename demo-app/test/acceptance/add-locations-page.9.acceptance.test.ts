// Acceptance check (protected after G3, P10/P16). Scenario: No demo tenant listing exists in any mode
// Requested path: demo-app/test/acceptance/add-locations-page.9.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('GET /demo/tenants is not_found whatever DEMO_MODE is, and src never reads DEMO_MODE', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const orig = process.env.DEMO_MODE;
  try {
    for (const v of [undefined, '0', '1']) {
      if (v === undefined) delete process.env.DEMO_MODE;
      else process.env.DEMO_MODE = v;
      const res = await fetch(`${base}/demo/tenants`);
      assert.equal(res.status, 404);
      assert.equal(await res.text(), '{"error":"not_found"}');
    }
  } finally {
    if (orig === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = orig;
    server.close();
    await db.close();
  }
  const src = join(import.meta.dirname, '../../src');
  for (const f of readdirSync(src, { recursive: true }) as string[]) {
    if (!/\.(ts|js|html)$/.test(f)) continue;
    assert.ok(!readFileSync(join(src, f), 'utf8').includes('DEMO_MODE'), f);
  }
});

