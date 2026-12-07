// Acceptance check (protected after G3, P10/P16). Scenario: Acting-tenant input is labelled and marked demo only
// Requested path: demo-app/test/acceptance/add-locations-page.8.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('acting-tenant input is labelled and marked demo only', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const html = await (await fetch(`${base}/locations`)).text();
    assert.ok(html.includes('<label for="acting-tenant">Acting as tenant id</label>'));
    assert.match(html, /<input\b[^>]*\sid="acting-tenant"/);
    assert.ok(html.includes('Demo only, not authentication'));
  } finally {
    server.close();
    await db.close();
  }
});

