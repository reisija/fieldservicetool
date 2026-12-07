// Acceptance check (protected after G3, P10/P16). Scenario: Partial refund on a paid invoice; void blocked by payment, then replaced
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.4.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('refunds keep paid status, cap per payment, and gate void', async () => {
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
  const issued = async (L: string, cents: number) => {
    const job = (await call('POST', '/jobs', L, {})).json;
    await call('POST', `/jobs/${job.id}/complete`, L, {});
    const inv = (await call('POST', '/invoices', L, { jobId: job.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: cents }] })).json;
    await call('POST', `/invoices/${inv.id}/issue`, L, {});
    return { job, inv };
  };
  try {
    const L = (await call('POST', '/franchisees', F, { name: 'L', franchisorId: F })).json.id;
    const a = await issued(L, 10000);
    const pay = (await call('POST', '/payments', L, { invoiceId: a.inv.id, amountCents: 10000, clientKey: 'refund-pay-1' })).json;
    const ref = await call('POST', '/refunds', L, { paymentId: pay.id, amountCents: 4000, clientKey: 'refund-key-1' });
    assert.equal(ref.status, 201);
    const g = (await call('GET', `/invoices/${a.inv.id}`, L)).json;
    assert.equal(g.status, 'paid');
    assert.equal(g.paidCents, 6000);
    assert.equal(g.balanceCents, 4000);
    const again = await call('POST', '/payments', L, { invoiceId: a.inv.id, amountCents: 100, clientKey: 'refund-pay-2' });
    assert.equal(again.status, 409);
    assert.equal(again.text, '{"error":"invalid_state"}');
    const over = await call('POST', '/refunds', L, { paymentId: pay.id, amountCents: 7000, clientKey: 'refund-key-2' });
    assert.equal(over.status, 409);
    assert.equal(over.text, '{"error":"over_refund"}');

    const b = await issued(L, 10000);
    const p3 = (await call('POST', '/payments', L, { invoiceId: b.inv.id, amountCents: 3000, clientKey: 'void-pay-01' })).json;
    const blocked = await call('POST', `/invoices/${b.inv.id}/void`, L, {});
    assert.equal(blocked.status, 409);
    assert.equal(blocked.text, '{"error":"invalid_state"}');
    assert.equal((await call('POST', '/refunds', L, { paymentId: p3.id, amountCents: 3000, clientKey: 'void-ref-01' })).status, 201);
    const v = await call('POST', `/invoices/${b.inv.id}/void`, L, {});
    assert.equal(v.status, 200);
    assert.equal(v.json.status, 'void');
    const payVoid = await call('POST', '/payments', L, { invoiceId: b.inv.id, amountCents: 100, clientKey: 'void-pay-02' });
    assert.equal(payVoid.status, 409);
    assert.equal(payVoid.text, '{"error":"invalid_state"}');
    const repl = await call('POST', '/invoices', L, { jobId: b.job.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: 9000 }] });
    assert.equal(repl.status, 201);
    const dup = await call('POST', '/invoices', L, { jobId: b.job.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: 9000 }] });
    assert.equal(dup.status, 409);
  } finally {
    server.close();
    await db.close();
  }
});

