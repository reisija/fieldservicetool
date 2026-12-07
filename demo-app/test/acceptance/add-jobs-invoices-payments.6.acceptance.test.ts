// Acceptance check (protected after G3, P10/P16). Scenario: Bad invoice bodies
// Requested path: demo-app/test/acceptance/add-jobs-invoices-payments.6.acceptance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer } from '../../src/server.ts';

test('invoice and payment bodies are whitelisted integers', async () => {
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
    const line = { itemCode: 'SVC', quantity: 1, unitCents: 100 };
    const bad: unknown[] = [
      { jobId: job.id, lines: [line], totalCents: 100 },
      { jobId: job.id, lines: Array.from({ length: 101 }, () => line) },
      { jobId: job.id, lines: [{ ...line, quantity: 1.5 }] },
      { jobId: job.id, lines: [{ ...line, unitCents: '100' }] },
      { jobId: job.id, lines: [{ ...line, itemCode: 'free text' }] },
      { jobId: job.id, lines: [] },
      { jobId: job.id, lines: [{ ...line, description: 'x' }] },
    ];
    for (const b of bad) {
      const r = await call('POST', '/invoices', L, b);
      assert.equal(r.status, 400, JSON.stringify(b).slice(0, 80));
      assert.equal(r.text, '{"error":"invalid_body"}');
    }
    assert.equal((await call('POST', '/jobs', L, { note: 'x' })).status, 400);
    const inv = (await call('POST', '/invoices', L, { jobId: job.id, lines: [line] })).json;
    await call('POST', `/invoices/${inv.id}/issue`, L, {});
    for (const b of [{ invoiceId: inv.id, amountCents: 0, clientKey: 'zero-key-01' }, { invoiceId: inv.id, amountCents: 50.5, clientKey: 'frac-key-01' }, { invoiceId: inv.id, amountCents: 50, clientKey: 'short' }]) {
      const r = await call('POST', '/payments', L, b);
      assert.equal(r.status, 400);
      assert.equal(r.text, '{"error":"invalid_body"}');
    }
    const cols = await db.query<{ n: number }>("select count(*)::int n from information_schema.columns where table_name in ('jobs','invoices','invoice_lines','payments','refunds','money_audit') and data_type in ('numeric','real','double precision')");
    assert.equal(cols.rows[0].n, 0);
  } finally {
    server.close();
    await db.close();
  }
});

