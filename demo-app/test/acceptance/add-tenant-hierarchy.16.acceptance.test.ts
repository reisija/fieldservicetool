// Acceptance check (protected after G3, P10/P16). Scenario: Route set equals covered set and routes are live
// Requested path: demo-app/test/acceptance/tenancy-route-coverage.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { migrate, openDb } from '../../src/db.ts';
import { createServer, listRoutes } from '../../src/server.ts';

const COVERED = [
  'GET /franchisors',
  'POST /franchisors',
  'GET /franchisees',
  'POST /franchisees',
  'GET /franchisees/:id',
  'PATCH /franchisees/:id/contact',
  'DELETE /franchisees/:id/contact',
  'POST /jobs',
  'POST /jobs/:id/complete',
  'GET /jobs',
  'GET /jobs/:id',
  'POST /invoices',
  'POST /invoices/:id/issue',
  'POST /invoices/:id/void',
  'GET /invoices',
  'GET /invoices/:id',
  'POST /payments',
  'POST /refunds',
];

test('listRoutes minus GET /health equals the covered set', () => {
  const routes = listRoutes();
  assert.deepEqual(new Set(routes.filter((r) => r !== 'GET /health')), new Set(COVERED));
  assert.ok(routes.includes('GET /health'));
  (routes as string[]).push('GET /mutated');
  assert.ok(!listRoutes().includes('GET /mutated'));
});

test('each covered route answers its happy path with a status other than 404', async () => {
  const db = await openDb();
  await migrate(db);
  const [P1, A] = [u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P1, 'P1']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [A, P1, 'A']);
  const server = createServer({ db });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, tenant: string, body?: unknown) =>
    (await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-tenant-id': tenant }, body: body === undefined ? undefined : JSON.stringify(body) })).status;
  try {
    assert.equal(await call('GET', '/franchisors', P1), 200);
    assert.equal(await call('POST', '/franchisors', P1, { name: 'N', portfolioId: P1 }), 201);
    assert.equal(await call('GET', '/franchisees', A), 200);
    assert.equal(await call('POST', '/franchisees', A, { name: 'N', franchisorId: A }), 201);
    const created = await fetch(base + '/franchisees', { method: 'POST', headers: { 'content-type': 'application/json', 'x-tenant-id': A }, body: JSON.stringify({ name: 'C', franchisorId: A }) });
    assert.equal(created.status, 201);
    const { id } = (await created.json()) as { id: string };
    assert.equal(await call('GET', `/franchisees/${id}`, A), 200);
    assert.equal(await call('PATCH', `/franchisees/${id}/contact`, A, { phone: '+15550100000' }), 200);
    assert.equal(await call('DELETE', `/franchisees/${id}/contact`, A), 204);
    const post = async (path: string, body?: unknown) => {
      const res = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tenant-id': id }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, body: (await res.json()) as { id: string } };
    };
    const lines = [{ itemCode: 'SVC', quantity: 1, unitCents: 10000 }];
    const job = await post('/jobs', {});
    assert.equal(job.status, 201);
    assert.equal(await call('POST', `/jobs/${job.body.id}/complete`, id), 200);
    assert.equal(await call('GET', '/jobs', id), 200);
    assert.equal(await call('GET', `/jobs/${job.body.id}`, id), 200);
    const invoice = await post('/invoices', { jobId: job.body.id, lines });
    assert.equal(invoice.status, 201);
    assert.equal(await call('POST', `/invoices/${invoice.body.id}/issue`, id), 200);
    assert.equal(await call('GET', '/invoices', id), 200);
    assert.equal(await call('GET', `/invoices/${invoice.body.id}`, id), 200);
    const payment = await post('/payments', { invoiceId: invoice.body.id, amountCents: 10000, clientKey: 'route-cov-pay' });
    assert.equal(payment.status, 201);
    assert.equal(await call('POST', '/refunds', id, { paymentId: payment.body.id, amountCents: 1000, clientKey: 'route-cov-ref' }), 201);
    const job2 = await post('/jobs', {});
    assert.equal(await call('POST', `/jobs/${job2.body.id}/complete`, id), 200);
    const draft = await post('/invoices', { jobId: job2.body.id, lines });
    assert.equal(draft.status, 201);
    assert.equal(await call('POST', `/invoices/${draft.body.id}/void`, id), 200);
  } finally {
    server.close();
    await db.close();
  }
});

