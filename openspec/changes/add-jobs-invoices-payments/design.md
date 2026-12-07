## Module
`demo-app/src/invoicing/` holds routes.ts, repo.ts, validate.ts and read.ts. All SQL runs through `withTenant(db, ctx, …)` as `app`. The module issues no SQL against `franchisees` or other modules' tables. `franchisor_id` comes from a read function exported by `src/tenancy/repo.ts` (added if missing), for example `getFranchiseeParent(tx, franchiseeId)`, and it is called inside the same transaction. `src/royalty.ts` is not created.

## Migration 0004_invoicing.sql
Every column carries a `-- class:` tag (internal, or money for the cents columns).

**jobs**
- Columns: id, franchisee_id, franchisor_id, status, created_at, completed_at.
- `status` has CHECK in ('scheduled','completed').

**invoices**
- Columns: id, franchisee_id, franchisor_id, job_id FK, status, total_cents bigint (null until issue), paid_cents bigint not null default 0, created_at, issued_at, voided_at.
- `status` has CHECK in ('draft','issued','paid','void').
- CHECK (paid_cents >= 0 AND (total_cents IS NULL OR paid_cents <= total_cents)). This is the M4 database backstop (G2 concurrency-evidence).
- Partial unique index on (job_id) WHERE status <> 'void'.

**invoice_lines**
- Columns: id, franchisee_id, franchisor_id, invoice_id, item_code, quantity int, unit_cents bigint, line_cents bigint.
- CHECKs: item_code matches '^[A-Z0-9_-]{1,32}$'; quantity is 1..10000; unit_cents is 0..100000000.

**payments**
- Columns: id, franchisee_id, franchisor_id, invoice_id NOT NULL, amount_cents bigint, client_key, recorded_at.
- amount_cents has CHECK > 0. UNIQUE(franchisee_id, client_key).

**refunds**
- Columns: id, franchisee_id, franchisor_id, payment_id FK, amount_cents bigint, client_key, recorded_at.
- amount_cents has CHECK > 0. UNIQUE(franchisee_id, client_key).

**money_audit**
- Columns: id, franchisee_id, franchisor_id, actor_tenant_id, actor_kind, entity, entity_id, action, from_status, to_status, amount_cents, total_cents, line_count, at.
- `actor_kind` defaults to 'tenant-placeholder'.

**RLS and grants**
- ENABLE and FORCE RLS on all six tables.
- The franchisee has SELECT, INSERT and UPDATE policies on `franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid`.
- The franchisor has a SELECT-only policy on franchisor_id.
- No policy references portfolio_id.
- money_audit: `app` is granted SELECT and INSERT only. The INSERT policy is WITH CHECK actor_tenant_id = tenant AND franchisee_id = tenant.

**Rollback**
- `0004_invoicing.down.sql` starts with a DO block that raises if any of the six tables has rows.
- It then drops the tables in the order refunds, payments, invoice_lines, invoices, jobs, money_audit.

## Money (M1, M4, M8)
- line_cents = quantity × unit_cents, and total = SUM(line_cents).
- These are integer operations, so A2 has no rounding point. R3 rounding happens once, in A3.
- Each SUM is cast with ::bigint and converted with Number() in the repo.
- The caps keep the maximum total at 1e14, which is below 2^53.
- No tax or surcharges are applied.
- paidCents = SUM(payments) − SUM(refunds) on the invoice. It is kept in `paid_cents` and updated in the same transaction.
- balanceCents = totalCents − paidCents.
- On a paid invoice, a balance above 0 means refunded money. A2 does not re-collect it, and a payment on a paid invoice returns 409 invalid_state (G2).
- Known limit: a fully refunded paid invoice cannot be voided in A2.

## Write order (payments and refunds)
1. Lock the invoice with SELECT … FOR UPDATE.
2. Look up the clientKey.
   - If the stored normalized fields match ({invoiceId, amountCents} for payments, {paymentId, amountCents} for refunds), return the stored row as 201. Write no row, no audit row and no event.
   - If the fields differ, return 409 idempotency_key_conflict.
3. Check the state.
   - A payment needs status issued.
   - A refund needs status issued or paid.
4. Check the amount.
   - A payment fails with overpayment if paid + amount > total.
   - A refund fails with over_refund if amount > payment.amount − the refunds already made on that payment.
5. Insert the row, update paid_cents and status (issued→paid when paid = total), and insert the audit rows.
6. Commit, then emit().

## State transitions
- Complete uses `UPDATE … WHERE status='scheduled' RETURNING`. If it changes 0 rows, the job is re-read and returned as 200.
- Issue sets total_cents and issued_at.
- Void is allowed from draft or issued only when paid_cents = 0.
- An invoice can be created only for a completed job, and only when the job has no non-void invoice. Otherwise the call returns 409 invalid_state.

## Audit (M7)
- Each write produces one row, written in the same transaction: job complete, invoice create (carrying total_cents and line_count, with no per-line rows), issue, void, payment, the issued→paid transition, and refund.
- Replays and rejected writes add no rows.

## Caller kind
- Before any SQL, the route layer resolves whether the tenant is a franchisee, a franchisor or a portfolio, using the tenancy read function.
- A non-franchisee on any POST gets 404 not_found.

## API
All keys are camelCase.
- **Job:** {id, franchiseeId, franchisorId, status, createdAt, completedAt}
- **Invoice:** {id, jobId, franchiseeId, franchisorId, status, lines:[{itemCode, quantity, unitCents, lineCents}], totalCents, paidCents, balanceCents, createdAt, issuedAt, voidedAt}. A draft shows totalCents as the derived sum of its lines.
- **Payment:** {id, invoiceId, amountCents, clientKey, recordedAt}
- **Refund:** {id, paymentId, invoiceId, amountCents, clientKey, recordedAt}
- clientKey must match `^[A-Za-z0-9_-]{8,64}$`.
- Status codes: creates return 201, transitions return 200, conflicts return 409.

## Read API (read.ts)
- `listInvoiceFacts(ctx, {from, to})` returns invoices with issued_at in [from, to) and status in (issued, paid). A voided draft never appears.
- `listPaymentsAndRefunds(ctx, {from, to})` returns rows by recorded_at, so refunds fall in their R4 period.
- Values are unrounded.
- Voids act retroactively by issuedAt, and voidedAt is stored for A4.

## Events
Events are emitted after commit through `emit()` at schema_version 1. They carry no PII. actor_role is franchisee_owner.
- job.completed
- invoice.issued
- invoice.voided
- payment.recorded (with invoice_status_after)
- refund.recorded

## Deferred and waived
- Deferred: deposits (M5), portfolio aggregates (A6), paging and indexes, the jobs filter, the load-smoke script, and NFR-A2-1 and NFR-A2-2.
- P25 is waived, because no flag registry exists.
- P26: none, because nothing user-facing varies.

## Rollback plan
- Before go-live, run the down migration. The guard stops it from running while data exists.
- After go-live, roll back by reverting the routes and shipping a forward fix.
- Money tables target RPO ≤ 5 min and RTO ≤ 1 h. Jobs target RPO ≤ 1 h and RTO ≤ 4 h. Tier A meets neither, and these figures are hypotheses.
