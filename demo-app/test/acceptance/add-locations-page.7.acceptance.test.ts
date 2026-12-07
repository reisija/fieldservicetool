// Acceptance check (protected after G3, P10/P16). Scenario: Shell nav has exactly one link to /locations
// Requested path: demo-app/test/acceptance/add-locations-page.7.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('GET / nav has exactly one link, to /locations', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const html = await (await fetch(`${base}/`)).text();
    assert.ok(html.includes('<nav><a href="/locations">Locations</a></nav>'));
    const nav = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(nav);
    assert.equal((nav[1].match(/<a\b/g) ?? []).length, 1);
  } finally {
    server.close();
    await db.close();
  }
});

