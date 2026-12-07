// Acceptance check (protected after G3, P10/P16). Scenario: Overpayment; invoice for a scheduled job
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.3.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('overpayment and invoicing a scheduled job are 409', async () => {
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
    const sched = (await call('POST', '/jobs', L, {})).json;
    const early = await call('POST', '/invoices', L, { jobId: sched.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: 100 }] });
    assert.equal(early.status, 409);
    assert.equal(early.text, '{"error":"invalid_state"}');
    await call('POST', `/jobs/${sched.id}/complete`, L, {});
    const inv = (await call('POST', '/invoices', L, { jobId: sched.id, lines: [{ itemCode: 'SVC', quantity: 1, unitCents: 10000 }] })).json;
    const draftPay = await call('POST', '/payments', L, { invoiceId: inv.id, amountCents: 100, clientKey: 'draft-pay-1' });
    assert.equal(draftPay.status, 409);
    assert.equal(draftPay.text, '{"error":"invalid_state"}');
    await call('POST', `/invoices/${inv.id}/issue`, L, {});
    assert.equal((await call('POST', '/payments', L, { invoiceId: inv.id, amountCents: 6000, clientKey: 'over-key-1' })).status, 201);
    const before = await db.query<{ n: number }>('select count(*)::int n from money_audit where franchisee_id = $1', [L]);
    const over = await call('POST', '/payments', L, { invoiceId: inv.id, amountCents: 6000, clientKey: 'over-key-2' });
    assert.equal(over.status, 409);
    assert.equal(over.text, '{"error":"overpayment"}');
    const after = await db.query<{ n: number }>('select count(*)::int n from money_audit where franchisee_id = $1', [L]);
    assert.equal(after.rows[0].n, before.rows[0].n);
    assert.equal((await call('GET', `/invoices/${inv.id}`, L)).json.paidCents, 6000);
  } finally {
    server.close();
    await db.close();
  }
});

