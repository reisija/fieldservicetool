// Acceptance check (protected after G3, P10/P16). Scenario: Complete a job twice; issue an invoice with derived total; partial then settling payment
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.1.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('job → invoice → paid flow in integer cents with audit rows', async () => {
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
    const job = await call('POST', '/jobs', L, {});
    assert.equal(job.status, 201);
    assert.equal(job.json.status, 'scheduled');
    const c1 = await call('POST', `/jobs/${job.json.id}/complete`, L, {});
    const c2 = await call('POST', `/jobs/${job.json.id}/complete`, L, {});
    const c3 = await call('POST', `/jobs/${job.json.id}/complete`, L, {});
    assert.equal(c1.status, 200);
    assert.equal(c1.json.status, 'completed');
    assert.equal(c2.text, c1.text);
    assert.equal(c3.text, c1.text);
    const completes = await db.query<{ n: number }>("select count(*)::int n from money_audit where entity_id = $1 and action = 'complete'", [job.json.id]);
    assert.equal(completes.rows[0].n, 1);
    const inv = await call('POST', '/invoices', L, { jobId: job.json.id, lines: [{ itemCode: 'SVC', quantity: 2, unitCents: 12550 }, { itemCode: 'PRT', quantity: 1, unitCents: 899 }] });
    assert.equal(inv.status, 201);
    assert.equal(inv.json.status, 'draft');
    const iss = await call('POST', `/invoices/${inv.json.id}/issue`, L, {});
    assert.equal(iss.status, 200);
    assert.equal(iss.json.status, 'issued');
    assert.equal(iss.json.totalCents, 25999);
    const p1 = await call('POST', '/payments', L, { invoiceId: inv.json.id, amountCents: 10000, clientKey: 'key-00000001' });
    assert.equal(p1.status, 201);
    let g = (await call('GET', `/invoices/${inv.json.id}`, L)).json;
    assert.equal(g.status, 'issued');
    assert.equal(g.paidCents, 10000);
    assert.equal(g.balanceCents, 15999);
    for (const k of ['totalCents', 'paidCents', 'balanceCents']) assert.ok(typeof g[k] === 'number' && Number.isSafeInteger(g[k]), k);
    assert.equal((await call('POST', '/payments', L, { invoiceId: inv.json.id, amountCents: 15999, clientKey: 'key-00000002' })).status, 201);
    g = (await call('GET', `/invoices/${inv.json.id}`, L)).json;
    assert.equal(g.status, 'paid');
    assert.equal(g.balanceCents, 0);
    const pa = await db.query<{ n: number }>("select count(*)::int n from money_audit where entity = 'payment' and franchisee_id = $1", [L]);
    assert.equal(pa.rows[0].n, 2);
  } finally {
    server.close();
    await db.close();
  }
});

