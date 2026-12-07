// Imports only types from ../server.ts so there is no runtime import cycle (and no TDZ on `routes`).
import type { Ctx, Handler, HandlerResult } from '../server.ts';
import { checkTenant, isUuid } from '../tenancy/validate.ts';
import {
  callerKind,
  completeJob,
  createInvoice,
  createJob,
  getInvoice,
  getJob,
  issueInvoice,
  listInvoices,
  listJobs,
  recordPayment,
  recordRefund,
  voidInvoice,
} from './repo.ts';
import type { Fail } from './repo.ts';
import { checkEmptyBody, checkInvoiceBody, checkPaymentBody, checkRefundBody } from './validate.ts';

const notFound = { status: 404, body: { error: 'not_found' } };
const result = <T>(out: T | Fail, status = 200): HandlerResult =>
  out && typeof out === 'object' && 'fail' in out
    ? { status: out.fail === 'not_found' ? 404 : 409, body: { error: out.fail } }
    : { status, body: out };

/** Writes are franchisee-only: a franchisor or portfolio gets the same 404 as an unknown id, before the body is read. */
async function writer(ctx: Ctx): Promise<HandlerResult | { tenantId: string }> {
  const t = checkTenant(ctx.tenantId);
  if ('status' in t) return t;
  return (await callerKind(ctx.db, t.tenantId)) === 'franchisee' ? t : notFound;
}

export function registerInvoicingRoutes(route: (m: string, p: string, h: Handler) => void): void {
  route('POST', '/jobs', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    const b = checkEmptyBody(ctx.body);
    if ('status' in b) return b;
    return { status: 201, body: await createJob(ctx.db, t.tenantId) };
  });

  route('POST', '/jobs/:id/complete', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    const job = await completeJob(ctx.db, t.tenantId, ctx.params.id);
    return job ? { body: job } : notFound;
  });

  route('GET', '/jobs', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    return { body: await listJobs(ctx.db, t.tenantId) };
  });

  route('GET', '/jobs/:id', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    const job = await getJob(ctx.db, t.tenantId, ctx.params.id);
    return job ? { body: job } : notFound;
  });

  route('POST', '/invoices', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    const b = checkInvoiceBody(ctx.body);
    if ('status' in b) return b;
    return result(await createInvoice(ctx.db, t.tenantId, b.jobId, b.lines), 201);
  });

  route('POST', '/invoices/:id/issue', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    return result(await issueInvoice(ctx.db, t.tenantId, ctx.params.id));
  });

  route('POST', '/invoices/:id/void', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    return result(await voidInvoice(ctx.db, t.tenantId, ctx.params.id));
  });

  route('GET', '/invoices', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    return { body: await listInvoices(ctx.db, t.tenantId) };
  });

  route('GET', '/invoices/:id', async (ctx) => {
    const t = checkTenant(ctx.tenantId);
    if ('status' in t) return t;
    if (!isUuid(ctx.params.id)) return notFound;
    const inv = await getInvoice(ctx.db, t.tenantId, ctx.params.id);
    return inv ? { body: inv } : notFound;
  });

  route('POST', '/payments', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    const b = checkPaymentBody(ctx.body);
    if ('status' in b) return b;
    return result(await recordPayment(ctx.db, t.tenantId, b), 201);
  });

  route('POST', '/refunds', async (ctx) => {
    const t = await writer(ctx);
    if ('status' in t) return t;
    const b = checkRefundBody(ctx.body);
    if ('status' in b) return b;
    return result(await recordRefund(ctx.db, t.tenantId, b), 201);
  });
}
