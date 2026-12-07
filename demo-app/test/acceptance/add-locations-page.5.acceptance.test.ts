// Acceptance check (protected after G3, P10/P16). Scenario: Unknown tenant gets an empty list and a not_found create
// Requested path: demo-app/test/acceptance/add-locations-page.5.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('unknown tenant: empty list on GET, not_found on POST', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const X = u();
  try {
    const list = await fetch(`${base}/franchisees`, { headers: { 'x-tenant-id': X } });
    assert.equal(list.status, 200);
    assert.deepEqual(await list.json(), []);
    const add = await fetch(`${base}/franchisees`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tenant-id': X }, body: JSON.stringify({ franchisorId: X, name: 'L' }) });
    assert.equal(add.status, 404);
    assert.equal(await add.text(), '{"error":"not_found"}');
  } finally {
    server.close();
    await db.close();
  }
});

