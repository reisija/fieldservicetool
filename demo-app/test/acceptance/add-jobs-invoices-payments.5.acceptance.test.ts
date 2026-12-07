// Acceptance check (protected after G3, P10/P16). Scenario: Cross-tenant access
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.5.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('other location 404, franchisor read-only, portfolio sees no rows', async () => {
  const db = await openDb();
  await migrate(db);
  const [P, F] = [u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [F, P, 'F']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, t: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': t }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, text, json: text ? JSON.parse(text) : undefined };
  };
  try {
    const A = (await call('POST', '/franchisees', F, { name: 'A', franchisorId: F })).json.id;
    const B = (await call('POST', '/franchisees', F, { name: 'B', franchisorId: F })).json.id;
    const job = (await call('POST', '/jobs', A, {})).json;
    await call('POST', `/jobs/${job.id}/complete`, A, {});
    const inv = (await call('POST', '/invoices', A, { jobId: job.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: 10000 }] })).json;
    await call('POST', `/invoices/${inv.id}/issue`, A, {});
    const unknown = await call('GET', `/invoices/${u()}`, B);
    assert.equal(unknown.status, 404);
    assert.equal(unknown.text, '{"error":"not_found"}');
    const leak = await call('GET', `/invoices/${inv.id}`, B);
    assert.equal(leak.status, 404);
    assert.equal(leak.text, unknown.text);
    const bPay = await call('POST', '/payments', B, { invoiceId: inv.id, amountCents: 100, clientKey: 'leak-key-01' });
    assert.equal(bPay.status, 404);
    assert.equal(bPay.text, unknown.text);
    assert.equal((await call('POST', `/jobs/${job.id}/complete`, B, {})).status, 404);
    assert.deepEqual((await call('GET', '/invoices', B)).json, []);
    const fr = await call('GET', `/invoices/${inv.id}`, F);
    assert.equal(fr.status, 200);
    assert.equal(fr.json.franchisorId, F);
    assert.equal(fr.json.franchiseeId, A);
    const fPay = await call('POST', '/payments', F, { invoiceId: inv.id, amountCents: 100, clientKey: 'franch-key1' });
    assert.equal(fPay.status, 404);
    assert.equal(fPay.text, unknown.text);
    assert.equal((await call('POST', '/jobs', F, {})).status, 404);
    const pList = await call('GET', '/invoices', P);
    assert.equal(pList.status, 200);
    assert.deepEqual(pList.json, []);
    assert.deepEqual((await call('GET', '/jobs', P)).json, []);
    const pRow = await call('GET', `/invoices/${inv.id}`, P);
    assert.equal(pRow.status, 404);
    assert.equal(pRow.text, unknown.text);
    const pays = await db.query<{ n: number }>('select count(*)::int n from payments');
    assert.equal(pays.rows[0].n, 0);
  } finally {
    server.close();
    await db.close();
  }
});

