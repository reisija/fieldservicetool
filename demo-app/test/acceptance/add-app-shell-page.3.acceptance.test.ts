// Acceptance check (protected after G3, P10/P16). Scenario: Badge script is served
// Requested path: demo-app/test/acceptance/add-app-shell-page.3.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('GET /badge.js serves the badge module and the page loads it', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/badge.js`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/javascript; charset=utf-8');
    assert.ok((await res.text()).includes('export function badgeState'));
    const html = await (await fetch(`${base}/`)).text();
    assert.ok(html.includes('<script type="module" src="/badge.js"></script>'));
  } finally {
    server.close();
    await db.close();
  }
});

