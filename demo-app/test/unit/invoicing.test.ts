import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as u } from 'node:crypto';
import { migrate, openDb } from '../../src/db.ts';
import type { Db } from '../../src/db.ts';
import { onEvent } from '../../src/events.ts';
import type { AppEvent } from '../../src/events.ts';
import { completeJob, createInvoice, createJob, issueInvoice, recordPayment, recordRefund, voidInvoice } from '../../src/invoicing/repo.ts';
import type { Invoice, Payment } from '../../src/invoicing/repo.ts';
import { listInvoiceFacts, listPaymentsAndRefunds } from '../../src/invoicing/read.ts';

async function setup() {
  const db = await openDb();
  await migrate(db);
  const [P, F, A, B] = [u(), u(), u(), u()];
  await db.query('insert into portfolios (id, name) values ($1, $2)', [P, 'P']);
  await db.query('insert into franchisors (id, portfolio_id, name) values ($1, $2, $3)', [F, P, 'F']);
  for (const L of [A, B]) await db.query('insert into franchisees (id, franchisor_id, portfolio_id, name) values ($1, $2, $3, $4)', [L, F, P, 'L']);
  return { db, F, A, B };
}

async function issued(db: Db, L: string, cents: number, at?: string): Promise<Invoice> {
  const job = await createJob(db, L);
  await completeJob(db, L, job.id);
  const inv = (await createInvoice(db, L, job.id, [{ itemCode: 'SVC', quantity: 1, unitCents: cents }])) as Invoice;
  await issueInvoice(db, L, inv.id);
  if (at) await db.query('update invoices set issued_at = $2 where id = $1', [inv.id, at]);
  return inv;
}

test('m.invoiced_revenue for 2 franchisees × 2 months; void drops out', async () => {
  const { db, F, A, B } = await setup();
  try {
    await issued(db, A, 1000, '2027-01-10T00:00:00Z');
    await issued(db, A, 2500, '2027-01-31T23:59:59Z');
    await issued(db, A, 700, '2027-02-01T00:00:00Z');
    await issued(db, B, 4000, '2027-01-15T00:00:00Z');
    await issued(db, B, 333, '2027-02-20T00:00:00Z');
    const voided = await issued(db, B, 9999, '2027-02-21T00:00:00Z');
    await voidInvoice(db, B, voided.id);
    const revenue = async (from: string, to: string) => {
      const out: Record<string, number> = {};
      for (const f of await listInvoiceFacts({ db, tenantId: F }, { from, to })) out[f.franchiseeId] = (out[f.franchiseeId] ?? 0) + f.totalCents;
      return out;
    };
    assert.deepEqual(await revenue('2027-01-01T00:00:00Z', '2027-02-01T00:00:00Z'), { [A]: 3500, [B]: 4000 });
    assert.deepEqual(await revenue('2027-02-01T00:00:00Z', '2027-03-01T00:00:00Z'), { [A]: 700, [B]: 333 });
    // A franchisee sees only its own facts.
    assert.deepEqual(await (async () => (await listInvoiceFacts({ db, tenantId: A }, { from: '2027-01-01', to: '2027-03-01' })).every((f) => f.franchiseeId === A))(), true);
  } finally {
    await db.close();
  }
});

test('R4: a refund falls in the period it was recorded, not the payment period', async () => {
  const { db, F, A } = await setup();
  try {
    const inv = await issued(db, A, 10000);
    const pay = (await recordPayment(db, A, { invoiceId: inv.id, amountCents: 10000, clientKey: 'r4-pay-0001' })) as Payment;
    const ref = (await recordRefund(db, A, { paymentId: pay.id, amountCents: 2500, clientKey: 'r4-ref-0001' })) as { id: string };
    await db.query('update payments set recorded_at = $2 where id = $1', [pay.id, '2027-01-20T00:00:00Z']);
    await db.query('update refunds set recorded_at = $2 where id = $1', [ref.id, '2027-02-03T00:00:00Z']);
    const jan = await listPaymentsAndRefunds({ db, tenantId: F }, { from: '2027-01-01', to: '2027-02-01' });
    const feb = await listPaymentsAndRefunds({ db, tenantId: F }, { from: '2027-02-01', to: '2027-03-01' });
    assert.deepEqual(jan.map((m) => [m.kind, m.amountCents]), [['payment', 10000]]);
    assert.deepEqual(feb.map((m) => [m.kind, m.amountCents, m.paymentId, m.invoiceId]), [['refund', 2500, pay.id, inv.id]]);
  } finally {
    await db.close();
  }
});

test('franchisorId on every row equals the A1 parent of the franchisee', async () => {
  const { db, F, A } = await setup();
  try {
    const inv = await issued(db, A, 500);
    const job = await createJob(db, A);
    assert.equal(job.franchisorId, F);
    assert.equal(inv.franchisorId, F);
    await recordPayment(db, A, { invoiceId: inv.id, amountCents: 500, clientKey: 'parent-key1' });
    for (const t of ['jobs', 'invoices', 'invoice_lines', 'payments', 'money_audit']) {
      const { rows } = await db.query<{ n: number }>(`select count(*)::int n from ${t} where franchisor_id <> $1`, [F]);
      assert.equal(rows[0].n, 0, t);
    }
  } finally {
    await db.close();
  }
});

test('audit failure rolls back the payment and no event is emitted; success emits after commit', async () => {
  const { db, A } = await setup();
  const events: AppEvent[] = [];
  const off = onEvent((e) => events.push(e));
  try {
    const inv = await issued(db, A, 1000);
    events.length = 0;
    // Fail the second audit row (issued→paid) so the payment insert and first audit row already ran in the transaction.
    await db.exec(`create function fail_paid_audit() returns trigger language plpgsql as $$
      begin if new.action = 'paid' then raise exception 'injected'; end if; return new; end $$;
      create trigger fail_paid_audit before insert on money_audit for each row execute function fail_paid_audit();`);
    await assert.rejects(recordPayment(db, A, { invoiceId: inv.id, amountCents: 1000, clientKey: 'atomic-key1' }));
    const count = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;
    assert.equal(await count('select count(*)::int n from payments'), 0);
    assert.equal(await count("select count(*)::int n from money_audit where entity = 'payment'"), 0);
    assert.equal(await count('select paid_cents::int n from invoices'), 0);
    assert.deepEqual(events, []);

    await db.exec('drop trigger fail_paid_audit on money_audit');
    const pay = (await recordPayment(db, A, { invoiceId: inv.id, amountCents: 1000, clientKey: 'atomic-key1' })) as Payment;
    assert.deepEqual(events.map((e) => [e.event, e.payment_id, e.invoice_status_after, e.schema_version, e.actor_role]), [
      ['payment.recorded', pay.id, 'paid', 1, 'franchisee_owner'],
    ]);
    // Replays emit nothing.
    await recordPayment(db, A, { invoiceId: inv.id, amountCents: 1000, clientKey: 'atomic-key1' });
    assert.equal(events.length, 1);
  } finally {
    off();
    await db.close();
  }
});
