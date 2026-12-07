// Acceptance check (protected after G3, P10/P16). Scenario: Replayed payment; key reuse with different amount
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.2.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('payment replay records once; key reuse with other amount is 409', async () => {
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
    const L = (await call('POST', '/franchisees', F, { name: 'L', franchisorId: F })).json.id;
    const job = (await call('POST', '/jobs', L, {})).json;
    await call('POST', `/jobs/${job.id}/complete`, L, {});
    const inv = (await call('POST', '/invoices', L, { jobId: job.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: 10000 }] })).json;
    await call('POST', `/invoices/${inv.id}/issue`, L, {});
    const body = { invoiceId: inv.id, amountCents: 5000, clientKey: 'retry-key-1' };
    const r = [await call('POST', '/payments', L, body), await call('POST', '/payments', L, body), await call('POST', '/payments', L, { clientKey: 'retry-key-1', amountCents: 5000, invoiceId: inv.id })];
    for (const x of r) assert.equal(x.status, 201);
    assert.equal(r[1].text, r[0].text);
    assert.equal(r[2].text, r[0].text);
    const rows = await db.query<{ n: number }>('select count(*)::int n from payments where franchisee_id = $1', [L]);
    assert.equal(rows.rows[0].n, 1);
    const audit = await db.query<{ n: number }>("select count(*)::int n from money_audit where entity = 'payment' and franchisee_id = $1", [L]);
    assert.equal(audit.rows[0].n, 1);
    const conflict = await call('POST', '/payments', L, { invoiceId: inv.id, amountCents: 7000, clientKey: 'retry-key-1' });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.text, '{"error":"idempotency_key_conflict"}');
    const after = await db.query<{ n: number }>('select count(*)::int n from payments where franchisee_id = $1', [L]);
    assert.equal(after.rows[0].n, 1);
    assert.equal((await call('GET', `/invoices/${inv.id}`, L)).json.paidCents, 5000);
  } finally {
    server.close();
    await db.close();
  }
});

