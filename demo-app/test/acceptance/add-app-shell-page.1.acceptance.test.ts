// Acceptance check (protected after G3, P10/P16). Scenario: Root serves the static shell
// Requested path: demo-app/test/acceptance/add-app-shell-page.1.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('GET / serves the static shell as one html response', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const errors: unknown[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => { errors.push(a); };
  try {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
    const html = await res.text();
    for (const s of ['<html lang="en"', '<meta name="viewport" content="width=device-width, initial-scale=1">', '<main', '<nav></nav>', 'Mini franchise ops', 'Not signed in', 'data-state="unknown"', 'status unknown']) {
      assert.ok(html.includes(s), `missing ${s}`);
    }
    const nav = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(nav);
    assert.ok(!nav[1].includes('<a'));
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(errors.length, 0);
  } finally {
    console.error = orig;
    server.close();
    await db.close();
  }
});

