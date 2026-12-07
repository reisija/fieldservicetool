// Acceptance check (protected after G3, P10/P16). Scenario: Locations page and scripts are served
// Requested path: demo-app/test/acceptance/add-locations-page.1.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('GET /locations serves the page and its scripts', async () => {
  const db = await openDb();
  await migrate(db);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/locations`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
    const html = await res.text();
    for (const s of ['<html lang="en"', '<meta name="viewport" content="width=device-width, initial-scale=1">', '<script type="module" src="/locations.js"></script>', '<nav><a href="/locations" aria-current="page">Locations</a></nav>', '<table', '<dialog']) {
      assert.ok(html.includes(s), `missing ${s}`);
    }
    const scripts: [string, RegExp][] = [
      ['/locations.js', /from\s*['"]\/locations-view\.js['"]/],
      ['/locations-view.js', /export function isSelfFranchisee/],
    ];
    for (const [path, marker] of scripts) {
      const r = await fetch(base + path);
      assert.equal(r.status, 200, path);
      assert.equal(r.headers.get('content-type'), 'text/javascript; charset=utf-8');
      assert.match(await r.text(), marker);
    }
    const slash = await fetch(`${base}/locations/`);
    assert.equal(slash.status, 404);
    await slash.text();
  } finally {
    server.close();
    await db.close();
  }
});

