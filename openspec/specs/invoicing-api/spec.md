# invoicing-api Specification

## Purpose
TBD - created by archiving change add-jobs-invoices-payments. Update Purpose after archive.
## Requirements
### Requirement: Job lifecycle
The system SHALL let a franchisee create a job in status `scheduled` (201) and complete it via POST /jobs/:id/complete, returning 200 with the job; a repeat completion MUST return 200 with an identical body and write no audit row.

#### Scenario: Complete a job twice
- **WHEN** a franchisee creates a job and calls POST /jobs/:id/complete three times
- **THEN** each call returns 200 with status `completed` and the same completedAt, and money_audit holds exactly one `complete` row for the job

### Requirement: Invoice totals from lines in integer cents
The system SHALL create a draft invoice only for a completed job, from 1..100 lines of `{itemCode, quantity, unitCents}`, with totalCents = SUM(quantity × unitCents) as a JSON integer, and MUST reject any other body key with 400 invalid_body.

#### Scenario: Issue an invoice with derived total
- **WHEN** an invoice is created with lines 2×12550 SVC and 1×899 PRT and then issued
- **THEN** create returns 201 with status `draft`, issue returns 200 with status `issued` and totalCents 25999, and the response types are numbers

#### Scenario: Invoice for a scheduled job
- **WHEN** POST /invoices names a job in status `scheduled`
- **THEN** the response is 409 `{"error":"invalid_state"}`

#### Scenario: Bad invoice bodies
- **WHEN** the body includes totalCents, or 101 lines, or quantity 1.5
- **THEN** each response is 400 `{"error":"invalid_body"}`

### Requirement: Payments are idempotent and never overpay
The system SHALL record a payment `{invoiceId, amountCents, clientKey}` against an issued invoice only, MUST return the original 201 body for a replay of the same clientKey and fields, MUST return 409 idempotency_key_conflict for the same key with different fields, and MUST return 409 overpayment when net paid would exceed totalCents.

#### Scenario: Partial then settling payment
- **WHEN** an issued invoice of 25999 receives payments of 10000 then 15999
- **THEN** after the first, paidCents is 10000, balanceCents is 15999 and status is `issued`; after the second, status is `paid`

#### Scenario: Replayed payment
- **WHEN** the same payment is posted three times with one clientKey
- **THEN** all three responses are 201 with byte-identical bodies, and one payments row plus one payment audit row exist

#### Scenario: Key reuse with different amount
- **WHEN** a clientKey already used for 5000 is posted with 7000
- **THEN** the response is 409 `{"error":"idempotency_key_conflict"}` and no row is written

#### Scenario: Overpayment
- **WHEN** an issued invoice of 10000 receives 6000 then 6000 under a different key
- **THEN** the second response is 409 `{"error":"overpayment"}` and paidCents stays 6000

### Requirement: Refunds per payment
The system SHALL record a refund `{paymentId, amountCents, clientKey}` on a payment of an issued or paid invoice, MUST reject with 409 over_refund when refunds on that payment would exceed its amount, and MUST NOT change the invoice status; paidCents is net of refunds and balanceCents = totalCents − paidCents.

#### Scenario: Partial refund on a paid invoice
- **WHEN** a paid invoice of 10000 gets a refund of 4000 on its payment
- **THEN** status stays `paid`, paidCents is 6000, balanceCents is 4000, a further payment returns 409 invalid_state, and a further refund of 7000 returns 409 over_refund

### Requirement: Void
The system SHALL void a draft or issued invoice via POST /invoices/:id/void (200) only when the net of its payments minus refunds is 0, and MUST otherwise return 409 invalid_state; a payment on a void invoice MUST return 409 invalid_state.

#### Scenario: Void blocked by payment, then replaced
- **WHEN** an issued invoice with a 3000 payment is voided, then the payment is fully refunded and it is voided again, and a new invoice is created for the same job
- **THEN** the first void returns 409 invalid_state, the second returns 200 with status `void`, and the new invoice returns 201

### Requirement: Tenant isolation
The system MUST return 404 `{"error":"not_found"}` byte-identical to an unknown id when another franchisee reads or writes a row, MUST give a franchisor read-only access to its franchisees' rows with 404 on every write, and MUST give a portfolio caller 200 [] on lists and 404 on id routes.

#### Scenario: Cross-tenant access
- **WHEN** franchisee B, the franchisor and the portfolio access franchisee A's invoice
- **THEN** B gets 404 identical to an unknown id, the franchisor gets 200 on GET and 404 on POST /payments, and the portfolio gets 200 [] on GET /invoices and 404 on GET /invoices/:id

### Requirement: Route registration
The system SHALL register exactly the 11 invoicing JSON routes through `listRoutes()`.

#### Scenario: Routes listed
- **WHEN** listRoutes() is called
- **THEN** it includes all 11 invoicing route keys

### Requirement: Append-only money audit and guarded rollback
The system MUST deny the `app` role UPDATE and DELETE on money_audit, and `0004_invoicing.down.sql` MUST raise and change nothing while any A2 row exists.

#### Scenario: Audit immutability and rollback guard
- **WHEN** app attempts UPDATE money_audit, and migrateDown('0004_invoicing') runs with one job present
- **THEN** the update fails, the down migration throws, and the jobs row count is unchanged

