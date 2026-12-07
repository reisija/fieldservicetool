// Acceptance check (protected after G3, P10/P16). Scenario: Acting-as slot is a static stub
// Requested path: demo-app/test/acceptance/add-app-shell-page.2.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('acting-as slot ignores x-tenant-id', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const id = '11111111-1111-1111-1111-111111111111';
  try {
    const res = await fetch(`${base}/`, { headers: { 'x-tenant-id': id } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Not signed in'));
    assert.ok(!html.includes(id));
  } finally {
    server.close();
    await db.close();
  }
});

