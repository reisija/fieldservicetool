// Read API for royalties (A3). Values are unrounded integer cents; R3 rounding happens once, in A3.
import { withTenant } from '../db.ts';
import type { Db } from '../db.ts';

export interface ReadCtx {
  db: Db;
  tenantId: string;
}
/** Half-open window [from, to). */
export interface Period {
  from: Date | string;
  to: Date | string;
}

export interface InvoiceFact {
  invoiceId: string;
  jobId: string;
  franchiseeId: string;
  franchisorId: string;
  status: string;
  totalCents: number;
  issuedAt: string;
  voidedAt: string | null;
}

export interface MoneyMovement {
  kind: 'payment' | 'refund';
  id: string;
  invoiceId: string;
  paymentId: string | null;
  franchiseeId: string;
  franchisorId: string;
  amountCents: number;
  recordedAt: string;
}

const ts = (d: Date | string) => new Date(d).toISOString();

/** Issued or paid invoices by issued_at. A voided invoice drops out of every period (voids act by issuedAt). */
export function listInvoiceFacts(ctx: ReadCtx, period: Period): Promise<InvoiceFact[]> {
  return withTenant(ctx.db, { tenantId: ctx.tenantId }, async (tx) => {
    const { rows } = await tx.query<{
      id: string;
      job_id: string;
      franchisee_id: string;
      franchisor_id: string;
      status: string;
      total_cents: unknown;
      issued_at: Date;
      voided_at: Date | null;
    }>(
      `select id, job_id, franchisee_id, franchisor_id, status, total_cents, issued_at, voided_at from invoices
       where status in ('issued', 'paid') and issued_at >= $1 and issued_at < $2 order by issued_at, id`,
      [ts(period.from), ts(period.to)],
    );
    return rows.map((r) => ({
      invoiceId: r.id,
      jobId: r.job_id,
      franchiseeId: r.franchisee_id,
      franchisorId: r.franchisor_id,
      status: r.status,
      totalCents: Number(r.total_cents),
      issuedAt: ts(r.issued_at),
      voidedAt: r.voided_at === null ? null : ts(r.voided_at),
    }));
  });
}

/** Payments and refunds by their own recorded_at, so a refund lands in the period it was made (R4). */
export function listPaymentsAndRefunds(ctx: ReadCtx, period: Period): Promise<MoneyMovement[]> {
  return withTenant(ctx.db, { tenantId: ctx.tenantId }, async (tx) => {
    const { rows } = await tx.query<{
      kind: 'payment' | 'refund';
      id: string;
      invoice_id: string;
      payment_id: string | null;
      franchisee_id: string;
      franchisor_id: string;
      amount_cents: unknown;
      recorded_at: Date;
    }>(
      `select * from (
         select 'payment' as kind, id, invoice_id, null::uuid as payment_id, franchisee_id, franchisor_id, amount_cents, recorded_at from payments
         union all
         select 'refund', r.id, p.invoice_id, r.payment_id, r.franchisee_id, r.franchisor_id, r.amount_cents, r.recorded_at
         from refunds r join payments p on p.id = r.payment_id
       ) m where recorded_at >= $1 and recorded_at < $2 order by recorded_at, id`,
      [ts(period.from), ts(period.to)],
    );
    return rows.map((r) => ({
      kind: r.kind,
      id: r.id,
      invoiceId: r.invoice_id,
      paymentId: r.payment_id,
      franchiseeId: r.franchisee_id,
      franchisorId: r.franchisor_id,
      amountCents: Number(r.amount_cents),
      recordedAt: ts(r.recorded_at),
    }));
  });
}
