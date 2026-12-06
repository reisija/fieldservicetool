// Acceptance check (protected after G3, P10/P16). Scenario: Thrown error message is not echoed
// Requested path: demo-app/test/acceptance/tenancy-internal-error.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer, route } from '../../src/server.ts';

// Test-only route; this file runs in its own process, so listRoutes() elsewhere is unaffected.
route('GET', '/__boom', () => {
  throw new Error('secret-detail');
});

test('unhandled error returns exactly {"error":"internal"}', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/__boom`);
    const text = await res.text();
    assert.equal(res.status, 500);
    assert.equal(text, '{"error":"internal"}');
    assert.ok(!text.includes('secret-detail'));
  } finally {
    server.close();
    await db.close();
  }
});

