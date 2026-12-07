import { randomUUID } from 'node:crypto';
import { withTenant } from '../db.ts';
import type { Db, Tx } from '../db.ts';
import { emit } from '../events.ts';
import { getCallerKind, getFranchiseeParent } from '../tenancy/repo.ts';
import type { CallerKind } from '../tenancy/repo.ts';
import type { LineInput } from './validate.ts';

export type FailCode = 'not_found' | 'invalid_state' | 'overpayment' | 'over_refund' | 'idempotency_key_conflict';
export type Fail = { fail: FailCode };
const fail = (code: FailCode): Fail => ({ fail: code });

const iso = (d: Date | string | null) => (d === null ? null : new Date(d).toISOString());
// PGlite returns bigint columns and ::bigint sums as non-number types; every money value goes through Number() (M8).
const cents = (v: unknown) => (v === null ? null : Number(v));

type Owner = { franchisee_id: string; franchisor_id: string };

export interface Job {
  id: string;
  franchiseeId: string;
  franchisorId: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
}
type JobRow = Owner & { id: string; status: string; created_at: Date; completed_at: Date | null };
const JOB_COLS = 'id, franchisee_id, franchisor_id, status, created_at, completed_at';
const toJob = (r: JobRow): Job => ({
  id: r.id,
  franchiseeId: r.franchisee_id,
  franchisorId: r.franchisor_id,
  status: r.status,
  createdAt: iso(r.created_at) as string,
  completedAt: iso(r.completed_at),
});

export interface Invoice {
  id: string;
  jobId: string;
  franchiseeId: string;
  franchisorId: string;
  status: string;
  lines: { itemCode: string; quantity: number; unitCents: number; lineCents: number }[];
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  createdAt: string;
  issuedAt: string | null;
  voidedAt: string | null;
}
type InvoiceRow = Owner & {
  id: string;
  job_id: string;
  status: string;
  total_cents: unknown;
  paid_cents: unknown;
  created_at: Date;
  issued_at: Date | null;
  voided_at: Date | null;
};
type LineRow = { invoice_id: string; item_code: string; quantity: number; unit_cents: unknown; line_cents: unknown };

/** Invoices matching `where` (on alias i) with their lines. Lines come back in insert order (ctid; lines are never updated). */
async function readInvoices(tx: Tx, where: string, params: unknown[]): Promise<Invoice[]> {
  const inv = await tx.query<InvoiceRow>(
    `select i.id, i.job_id, i.franchisee_id, i.franchisor_id, i.status, i.total_cents, i.paid_cents, i.created_at, i.issued_at, i.voided_at
     from invoices i where ${where} order by i.created_at, i.id`,
    params,
  );
  const lines = await tx.query<LineRow>(
    `select l.invoice_id, l.item_code, l.quantity, l.unit_cents, l.line_cents
     from invoice_lines l join invoices i on i.id = l.invoice_id where ${where} order by l.ctid`,
    params,
  );
  return inv.rows.map((r) => {
    const own = lines.rows
      .filter((l) => l.invoice_id === r.id)
      .map((l) => ({ itemCode: l.item_code, quantity: l.quantity, unitCents: cents(l.unit_cents) as number, lineCents: cents(l.line_cents) as number }));
    // A draft has no stored total yet; it shows the derived sum of its lines.
    const total = r.total_cents === null ? own.reduce((s, l) => s + l.lineCents, 0) : (cents(r.total_cents) as number);
    const paid = cents(r.paid_cents) as number;
    return {
      id: r.id,
      jobId: r.job_id,
      franchiseeId: r.franchisee_id,
      franchisorId: r.franchisor_id,
      status: r.status,
      lines: own,
      totalCents: total,
      paidCents: paid,
      balanceCents: total - paid,
      createdAt: iso(r.created_at) as string,
      issuedAt: iso(r.issued_at),
      voidedAt: iso(r.voided_at),
    };
  });
}

export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  clientKey: string;
  recordedAt: string;
}
type PaymentRow = { id: string; invoice_id: string; amount_cents: unknown; client_key: string; recorded_at: Date };
const PAYMENT_COLS = 'id, invoice_id, amount_cents, client_key, recorded_at';
const toPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  invoiceId: r.invoice_id,
  amountCents: cents(r.amount_cents) as number,
  clientKey: r.client_key,
  recordedAt: iso(r.recorded_at) as string,
});

export interface Refund {
  id: string;
  paymentId: string;
  invoiceId: string;
  amountCents: number;
  clientKey: string;
  recordedAt: string;
}
type RefundRow = PaymentRow & { payment_id: string };
const REFUND_SELECT =
  'select r.id, r.payment_id, p.invoice_id, r.amount_cents, r.client_key, r.recorded_at from refunds r join payments p on p.id = r.payment_id';
const toRefund = (r: RefundRow): Refund => ({ ...toPayment(r), id: r.id, paymentId: r.payment_id, invoiceId: r.invoice_id });

interface AuditRow {
  entity: 'job' | 'invoice' | 'payment' | 'refund';
  entityId: string;
  action: string;
  from?: string | null;
  to?: string | null;
  amountCents?: number | null;
  totalCents?: number | null;
  lineCount?: number | null;
}

/** One money_audit row in the caller's transaction (M7). Only franchisees write, so actor and owner are the same tenant. */
async function audit(tx: Tx, tenantId: string, franchisorId: string, a: AuditRow): Promise<void> {
  await tx.query(
    `insert into money_audit (franchisee_id, franchisor_id, actor_tenant_id, entity, entity_id, action, from_status, to_status, amount_cents, total_cents, line_count)
     values ($1, $2, $1, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [tenantId, franchisorId, a.entity, a.entityId, a.action, a.from ?? null, a.to ?? null, a.amountCents ?? null, a.totalCents ?? null, a.lineCount ?? null],
  );
}

/** Post-commit event at schema_version 1. Ids and cents only, no PII. */
function emitEvent(event: string, owner: Owner, fields: Record<string, unknown>): void {
  emit({
    event,
    event_id: randomUUID(),
    occurred_at: new Date().toISOString(),
    franchisor_id: owner.franchisor_id,
    franchisee_id: owner.franchisee_id,
    actor_role: 'franchisee_owner',
    schema_version: 1,
    ...fields,
  });
}

export function callerKind(db: Db, tenantId: string): Promise<CallerKind | null> {
  return withTenant(db, { tenantId }, (tx) => getCallerKind(tx, tenantId));
}

export function createJob(db: Db, tenantId: string): Promise<Job> {
  return withTenant(db, { tenantId }, async (tx) => {
    const parent = await getFranchiseeParent(tx, tenantId);
    const { rows } = await tx.query<JobRow>(
      `insert into jobs (franchisee_id, franchisor_id) values ($1, $2) returning ${JOB_COLS}`,
      [tenantId, parent],
    );
    return toJob(rows[0]);
  });
}

export function listJobs(db: Db, tenantId: string): Promise<Job[]> {
  return withTenant(db, { tenantId }, async (tx) =>
    (await tx.query<JobRow>(`select ${JOB_COLS} from jobs order by created_at, id`)).rows.map(toJob),
  );
}

export function getJob(db: Db, tenantId: string, id: string): Promise<Job | null> {
  return withTenant(db, { tenantId }, async (tx) => {
    const { rows } = await tx.query<JobRow>(`select ${JOB_COLS} from jobs where id = $1`, [id]);
    return rows[0] ? toJob(rows[0]) : null;
  });
}

/** scheduled → completed. A repeat finds 0 rows to update and returns the stored job with no audit row or event. */
export async function completeJob(db: Db, tenantId: string, id: string): Promise<Job | null> {
  const out = await withTenant(db, { tenantId }, async (tx) => {
    const done = await tx.query<JobRow>(
      `update jobs set status = 'completed', completed_at = now() where id = $1 and status = 'scheduled' returning ${JOB_COLS}`,
      [id],
    );
    const row = done.rows[0];
    if (row) {
      await audit(tx, tenantId, row.franchisor_id, { entity: 'job', entityId: id, action: 'complete', from: 'scheduled', to: 'completed' });
      return { row, changed: true };
    }
    const found = await tx.query<JobRow>(`select ${JOB_COLS} from jobs where id = $1 and franchisee_id = $2`, [id, tenantId]);
    return found.rows[0] ? { row: found.rows[0], changed: false } : null;
  });
  if (!out) return null;
  if (out.changed) emitEvent('job.completed', out.row, { job_id: id });
  return toJob(out.row);
}

export function listInvoices(db: Db, tenantId: string): Promise<Invoice[]> {
  return withTenant(db, { tenantId }, (tx) => readInvoices(tx, 'true', []));
}

export function getInvoice(db: Db, tenantId: string, id: string): Promise<Invoice | null> {
  return withTenant(db, { tenantId }, async (tx) => (await readInvoices(tx, 'i.id = $1', [id]))[0] ?? null);
}

/** Draft invoice for a completed job with no live invoice. line_cents = quantity × unit_cents; no rounding in A2 (M1). */
export async function createInvoice(db: Db, tenantId: string, jobId: string, lines: LineInput[]): Promise<Invoice | Fail> {
  try {
    return await withTenant(db, { tenantId }, async (tx) => {
      const job = (
        await tx.query<{ status: string; franchisor_id: string }>(
          'select status, franchisor_id from jobs where id = $1 and franchisee_id = $2 for update',
          [jobId, tenantId],
        )
      ).rows[0];
      if (!job) return fail('not_found');
      if (job.status !== 'completed') return fail('invalid_state');
      const live = await tx.query("select 1 from invoices where job_id = $1 and status <> 'void'", [jobId]);
      if (live.rows.length) return fail('invalid_state');
      const { rows } = await tx.query<{ id: string }>(
        'insert into invoices (franchisee_id, franchisor_id, job_id) values ($1, $2, $3) returning id',
        [tenantId, job.franchisor_id, jobId],
      );
      const id = rows[0].id;
      let total = 0;
      for (const l of lines) {
        total += l.quantity * l.unitCents;
        await tx.query(
          'insert into invoice_lines (franchisee_id, franchisor_id, invoice_id, item_code, quantity, unit_cents, line_cents) values ($1, $2, $3, $4, $5, $6, $7)',
          [tenantId, job.franchisor_id, id, l.itemCode, l.quantity, l.unitCents, l.quantity * l.unitCents],
        );
      }
      await audit(tx, tenantId, job.franchisor_id, { entity: 'invoice', entityId: id, action: 'create', to: 'draft', totalCents: total, lineCount: lines.length });
      return (await readInvoices(tx, 'i.id = $1', [id]))[0];
    });
  } catch (e) {
    // A concurrent create for the same job hits invoices_job_id_live_idx.
    if ((e as { code?: unknown } | null)?.code === '23505') return fail('invalid_state');
    throw e;
  }
}

type LockedInvoice = Owner & { status: string; total_cents: unknown; paid_cents: unknown };
const lockInvoice = async (tx: Tx, tenantId: string, id: string) =>
  (
    await tx.query<LockedInvoice>(
      'select franchisee_id, franchisor_id, status, total_cents, paid_cents from invoices where id = $1 and franchisee_id = $2 for update',
      [id, tenantId],
    )
  ).rows[0];

export async function issueInvoice(db: Db, tenantId: string, id: string): Promise<Invoice | Fail> {
  const out = await withTenant(db, { tenantId }, async (tx) => {
    const inv = await lockInvoice(tx, tenantId, id);
    if (!inv) return fail('not_found');
    if (inv.status !== 'draft') return fail('invalid_state');
    await tx.query(
      `update invoices set status = 'issued', issued_at = now(),
         total_cents = (select sum(line_cents)::bigint from invoice_lines where invoice_id = $1) where id = $1`,
      [id],
    );
    const issued = (await readInvoices(tx, 'i.id = $1', [id]))[0];
    await audit(tx, tenantId, inv.franchisor_id, {
      entity: 'invoice',
      entityId: id,
      action: 'issue',
      from: 'draft',
      to: 'issued',
      totalCents: issued.totalCents,
      lineCount: issued.lines.length,
    });
    return { inv, issued };
  });
  if ('fail' in out) return out;
  emitEvent('invoice.issued', out.inv, { invoice_id: id, job_id: out.issued.jobId, total_cents: out.issued.totalCents, line_count: out.issued.lines.length });
  return out.issued;
}

/** Void from draft or issued, only when net paid is 0. */
export async function voidInvoice(db: Db, tenantId: string, id: string): Promise<Invoice | Fail> {
  const out = await withTenant(db, { tenantId }, async (tx) => {
    const inv = await lockInvoice(tx, tenantId, id);
    if (!inv) return fail('not_found');
    if (!['draft', 'issued'].includes(inv.status) || cents(inv.paid_cents) !== 0) return fail('invalid_state');
    await tx.query("update invoices set status = 'void', voided_at = now() where id = $1", [id]);
    await audit(tx, tenantId, inv.franchisor_id, { entity: 'invoice', entityId: id, action: 'void', from: inv.status, to: 'void' });
    return { inv, voided: (await readInvoices(tx, 'i.id = $1', [id]))[0] };
  });
  if ('fail' in out) return out;
  emitEvent('invoice.voided', out.inv, { invoice_id: id, from_status: out.inv.status });
  return out.voided;
}

/** Write order per design: lock invoice, clientKey lookup, state, amount, insert + audit, commit, emit. */
export async function recordPayment(
  db: Db,
  tenantId: string,
  input: { invoiceId: string; amountCents: number; clientKey: string },
): Promise<Payment | Fail> {
  const out = await withTenant(db, { tenantId }, async (tx) => {
    const inv = await lockInvoice(tx, tenantId, input.invoiceId);
    if (!inv) return fail('not_found');
    const prior = (
      await tx.query<PaymentRow>(`select ${PAYMENT_COLS} from payments where franchisee_id = $1 and client_key = $2`, [tenantId, input.clientKey])
    ).rows[0];
    if (prior) {
      const same = prior.invoice_id === input.invoiceId && cents(prior.amount_cents) === input.amountCents;
      return same ? { payment: toPayment(prior), replay: true as const } : fail('idempotency_key_conflict');
    }
    if (inv.status !== 'issued') return fail('invalid_state');
    const total = cents(inv.total_cents) as number;
    const paid = (cents(inv.paid_cents) as number) + input.amountCents;
    if (paid > total) return fail('overpayment');
    const { rows } = await tx.query<PaymentRow>(
      `insert into payments (franchisee_id, franchisor_id, invoice_id, amount_cents, client_key) values ($1, $2, $3, $4, $5) returning ${PAYMENT_COLS}`,
      [tenantId, inv.franchisor_id, input.invoiceId, input.amountCents, input.clientKey],
    );
    const statusAfter = paid === total ? 'paid' : 'issued';
    await tx.query('update invoices set paid_cents = $2, status = $3 where id = $1', [input.invoiceId, paid, statusAfter]);
    await audit(tx, tenantId, inv.franchisor_id, { entity: 'payment', entityId: rows[0].id, action: 'record', amountCents: input.amountCents });
    if (statusAfter === 'paid') {
      await audit(tx, tenantId, inv.franchisor_id, { entity: 'invoice', entityId: input.invoiceId, action: 'paid', from: 'issued', to: 'paid', totalCents: total });
    }
    return { payment: toPayment(rows[0]), inv, statusAfter };
  });
  if ('fail' in out) return out;
  if ('replay' in out) return out.payment;
  emitEvent('payment.recorded', out.inv, {
    payment_id: out.payment.id,
    invoice_id: input.invoiceId,
    amount_cents: input.amountCents,
    invoice_status_after: out.statusAfter,
  });
  return out.payment;
}

/** Refunds lower net paid and never change the invoice status (M10). Ceiling is per payment (M9). */
export async function recordRefund(
  db: Db,
  tenantId: string,
  input: { paymentId: string; amountCents: number; clientKey: string },
): Promise<Refund | Fail> {
  const out = await withTenant(db, { tenantId }, async (tx) => {
    const pay = (
      await tx.query<PaymentRow>(`select ${PAYMENT_COLS} from payments where id = $1 and franchisee_id = $2`, [input.paymentId, tenantId])
    ).rows[0];
    if (!pay) return fail('not_found');
    const inv = await lockInvoice(tx, tenantId, pay.invoice_id);
    if (!inv) return fail('not_found');
    const prior = (await tx.query<RefundRow>(`${REFUND_SELECT} where r.franchisee_id = $1 and r.client_key = $2`, [tenantId, input.clientKey])).rows[0];
    if (prior) {
      const same = prior.payment_id === input.paymentId && cents(prior.amount_cents) === input.amountCents;
      return same ? { refund: toRefund(prior), replay: true as const } : fail('idempotency_key_conflict');
    }
    if (!['issued', 'paid'].includes(inv.status)) return fail('invalid_state');
    const refunded = (
      await tx.query<{ s: unknown }>('select coalesce(sum(amount_cents), 0)::bigint s from refunds where payment_id = $1', [input.paymentId])
    ).rows[0].s;
    if (input.amountCents > (cents(pay.amount_cents) as number) - (cents(refunded) as number)) return fail('over_refund');
    const { rows } = await tx.query<{ id: string }>(
      'insert into refunds (franchisee_id, franchisor_id, payment_id, amount_cents, client_key) values ($1, $2, $3, $4, $5) returning id',
      [tenantId, inv.franchisor_id, input.paymentId, input.amountCents, input.clientKey],
    );
    await tx.query('update invoices set paid_cents = paid_cents - $2 where id = $1', [pay.invoice_id, input.amountCents]);
    await audit(tx, tenantId, inv.franchisor_id, { entity: 'refund', entityId: rows[0].id, action: 'record', amountCents: input.amountCents });
    const refund = toRefund((await tx.query<RefundRow>(`${REFUND_SELECT} where r.id = $1`, [rows[0].id])).rows[0]);
    return { refund, inv };
  });
  if ('fail' in out) return out;
  if ('replay' in out) return out.refund;
  emitEvent('refund.recorded', out.inv, {
    refund_id: out.refund.id,
    payment_id: input.paymentId,
    invoice_id: out.refund.invoiceId,
    amount_cents: input.amountCents,
  });
  return out.refund;
}
