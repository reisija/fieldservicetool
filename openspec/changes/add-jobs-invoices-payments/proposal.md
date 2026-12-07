## Why
A location cannot record jobs, invoices, payments or refunds, so the system holds no recorded revenue for royalties (A3), period close (A4) or rollups (A6). This money data has to be stored in integer cents, recorded idempotently, audited on every write and isolated per tenant. Otherwise every later royalty number would be wrong or impossible to explain.

## What Changes
- New module `demo-app/src/invoicing/` (routes.ts, repo.ts, validate.ts, read.ts), registered via `registerInvoicingRoutes(route)`.
- Migration `0004_invoicing.sql` creates jobs, invoices, invoice_lines, payments, refunds and money_audit. Every column carries a `-- class:` tag, every table has forced RLS, and `0004_invoicing.down.sql` refuses to run while any A2 row exists.
- 11 JSON routes: POST /jobs, POST /jobs/:id/complete, GET /jobs, GET /jobs/:id, POST /invoices, POST /invoices/:id/issue, POST /invoices/:id/void, GET /invoices, GET /invoices/:id, POST /payments, POST /refunds.
- Job states are scheduled→completed. Invoice states are draft→issued→paid, plus issued→void and draft→void (an M2 deviation).
- Idempotent payments and refunds on `clientKey`. Overpayment and over-refund are rejected. Job completion is naturally idempotent.
- New 409 codes: invalid_state, overpayment, over_refund, idempotency_key_conflict.
- Read API for A3: `listInvoiceFacts` and `listPaymentsAndRefunds`.
- Five post-commit events: job.completed, invoice.issued, invoice.voided, payment.recorded, refund.recorded.
- `money.md` gains M9 (refund eligibility and ceiling) and M10 (status after a refund), marked inferred, owner the PM.
- Deferred: deposits (M5), portfolio aggregates (to A6), list paging and indexes, the job-list filter, the job.created and invoice.created events, and the load-smoke script.
