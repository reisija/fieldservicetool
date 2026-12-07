// Acceptance check (protected after G3, P10/P16). Scenario: Undefined page paths stay JSON 404
// Requested path: demo-app/test/acceptance/add-app-shell-page.5.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('HEAD / and GET /index.html return JSON 404', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const head = await fetch(`${base}/`, { method: 'HEAD' });
    assert.equal(head.status, 404);
    assert.equal(head.headers.get('content-type'), 'application/json');
    const idx = await fetch(`${base}/index.html`);
    assert.equal(idx.status, 404);
    assert.equal(idx.headers.get('content-type'), 'application/json');
    assert.equal(await idx.text(), '{"error":"not_found"}');
  } finally {
    server.close();
    await db.close();
  }
});

