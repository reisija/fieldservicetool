// Acceptance check (protected after G3, P10/P16). Scenario: Direct parent creates a child
// Requested path: demo-app/test/acceptance/tenancy-create.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

test('portfolio creates a franchisor and franchisor creates a franchisee', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, P2, A, B] = [u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2), ($3, $4)', [P1, 'P1', P2, 'P2']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3), ($4, $2, $5)', [A, P1, 'A', B, 'B']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, tenant: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, json: await res.json() };
  };
  const count = async (t: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${t}`)).rows[0].n;
  const listIds = async (path: string, tenant: string) => ((await call('GET', path, tenant)).json as Array<{ id: string }>).map((r) => r.id);
  try {
    const f0 = await count('franchisors');
    const fr = await call('POST', '/franchisors', P1, { name: 'New', portfolioId: P1 });
    assert.equal(fr.status, 201);
    assert.match(fr.json.id, UUID);
    assert.equal(fr.json.name, 'New');
    assert.equal(fr.json.portfolioId, P1);
    assert.equal(await count('franchisors'), f0 + 1);
    assert.ok((await listIds('/franchisors', P1)).includes(fr.json.id));
    assert.ok(!(await listIds('/franchisors', P2)).includes(fr.json.id));

    const e0 = await count('franchisees');
    const fe = await call('POST', '/franchisees', A, { name: 'A3', franchisorId: A });
    assert.equal(fe.status, 201);
    assert.match(fe.json.id, UUID);
    assert.equal(fe.json.name, 'A3');
    assert.equal(fe.json.franchisorId, A);
    assert.equal(fe.json.portfolioId, P1);
    assert.equal(await count('franchisees'), e0 + 1);
    assert.ok((await listIds('/franchisees', A)).includes(fe.json.id));
    assert.ok((await listIds('/franchisees', P1)).includes(fe.json.id));
    assert.ok(!(await listIds('/franchisees', B)).includes(fe.json.id));
    assert.ok(!(await listIds('/franchisees', P2)).includes(fe.json.id));
  } finally {
    server.close();
    await db.close();
  }
});

