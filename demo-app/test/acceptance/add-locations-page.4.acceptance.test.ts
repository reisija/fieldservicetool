// Acceptance check (protected after G3, P10/P16). Scenario: Locations of one franchisor are invisible to another
// Requested path: demo-app/test/acceptance/add-locations-page.4.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('documented demo setup: each franchisor sees only its own locations', async () => {
  const view = await import(pathToFileURL(join(import.meta.dirname, '../../src/web/locations-view.js')).href);
  const db = await openDb();
  await migrate(db);
  const P = u();
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'Demo portfolio']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, json: (await res.json()) as any };
  };
  try {
    const f1 = await call('POST', '/franchisors', P, { portfolioId: P, name: 'Demo Brand A' });
    const f2 = await call('POST', '/franchisors', P, { portfolioId: P, name: 'Demo Brand B' });
    assert.equal(f1.status, 201);
    assert.equal(f2.status, 201);
    const ids: Record<string, string[]> = { [f1.json.id]: [], [f2.json.id]: [] };
    for (const f of Object.keys(ids)) {
      for (const n of ['Location 1', 'Location 2']) {
        const c = await call('POST', '/franchisees', f, { franchisorId: f, name: n });
        assert.equal(c.status, 201);
        ids[f].push(c.json.id);
      }
    }
    const a = await call('GET', '/franchisees', f1.json.id);
    assert.equal(a.status, 200);
    assert.equal(a.json.length, 2);
    assert.ok(a.json.length < 100);
    assert.deepEqual(new Set(a.json.map((r: any) => r.id)), new Set(ids[f1.json.id]));
    assert.equal(view.isUnsupportedList(a.json, f1.json.id), false);
    const b = await call('GET', '/franchisees', f2.json.id);
    for (const id of ids[f1.json.id]) assert.ok(!b.json.some((r: any) => r.id === id));
    const self = ids[f1.json.id][0];
    const s = await call('GET', '/franchisees', self);
    assert.equal(s.json.length, 1);
    assert.equal(s.json[0].id, self);
    assert.equal(view.isSelfFranchisee(s.json, self), true);
  } finally {
    server.close();
    await db.close();
  }
});

