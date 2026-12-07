-- Jobs, invoices, payments, refunds and the money audit (A2). Every column carries a data class tag at the end of its line.
-- Money is integer cents in bigint. franchisor_id is denormalized from the franchisee for the franchisor read policy.
create table jobs (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  status text not null default 'scheduled' check (status in ('scheduled', 'completed')), -- class: internal
  created_at timestamptz not null default now(), -- class: internal
  completed_at timestamptz -- class: internal
);

create table invoices (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  job_id uuid not null references jobs(id), -- class: internal
  status text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'void')), -- class: internal
  total_cents bigint, -- class: money
  paid_cents bigint not null default 0, -- class: money
  created_at timestamptz not null default now(), -- class: internal
  issued_at timestamptz, -- class: internal
  voided_at timestamptz, -- class: internal
  -- M4 backstop: net paid never goes negative or above the issued total, even under concurrent writes.
  constraint invoices_paid_within_total check (paid_cents >= 0 and (total_cents is null or paid_cents <= total_cents))
);

-- At most one non-void invoice per job.
create unique index invoices_job_id_live_idx on invoices (job_id) where status <> 'void';

create table invoice_lines (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  invoice_id uuid not null references invoices(id), -- class: internal
  item_code text not null check (item_code ~ '^[A-Z0-9_-]{1,32}$'), -- class: internal
  quantity int not null check (quantity between 1 and 10000), -- class: internal
  unit_cents bigint not null check (unit_cents between 0 and 100000000), -- class: money
  line_cents bigint not null, -- class: money
  constraint invoice_lines_line_cents check (line_cents = quantity * unit_cents)
);

create table payments (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  invoice_id uuid not null references invoices(id), -- class: internal
  amount_cents bigint not null check (amount_cents > 0), -- class: money
  client_key text not null, -- class: internal
  recorded_at timestamptz not null default now(), -- class: internal
  unique (franchisee_id, client_key)
);

create table refunds (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  payment_id uuid not null references payments(id), -- class: internal
  amount_cents bigint not null check (amount_cents > 0), -- class: money
  client_key text not null, -- class: internal
  recorded_at timestamptz not null default now(), -- class: internal
  unique (franchisee_id, client_key)
);

-- Append-only audit of every money write (M7).
create table money_audit (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  actor_tenant_id uuid not null, -- class: internal
  actor_kind text not null default 'tenant-placeholder', -- class: internal
  entity text not null, -- class: internal
  entity_id uuid not null, -- class: internal
  action text not null, -- class: internal
  from_status text, -- class: internal
  to_status text, -- class: internal
  amount_cents bigint, -- class: money
  total_cents bigint, -- class: money
  line_count int, -- class: internal
  at timestamptz not null default now() -- class: internal
);

alter table jobs enable row level security;
alter table jobs force row level security;
alter table invoices enable row level security;
alter table invoices force row level security;
alter table invoice_lines enable row level security;
alter table invoice_lines force row level security;
alter table payments enable row level security;
alter table payments force row level security;
alter table refunds enable row level security;
alter table refunds force row level security;
alter table money_audit enable row level security;
alter table money_audit force row level security;

-- The franchisee reads and writes its own rows; the franchisor only reads. No policy grants the portfolio access.
create policy jobs_select on jobs for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id));
create policy jobs_insert on jobs for insert
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
create policy jobs_update on jobs for update
  using (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy invoices_select on invoices for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id));
create policy invoices_insert on invoices for insert
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
create policy invoices_update on invoices for update
  using (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy invoice_lines_select on invoice_lines for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id));
create policy invoice_lines_insert on invoice_lines for insert
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
create policy invoice_lines_update on invoice_lines for update
  using (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy payments_select on payments for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id));
create policy payments_insert on payments for insert
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
create policy payments_update on payments for update
  using (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy refunds_select on refunds for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id));
create policy refunds_insert on refunds for insert
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
create policy refunds_update on refunds for update
  using (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  with check (franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy money_audit_select on money_audit for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id));
create policy money_audit_insert on money_audit for insert
  with check (
    actor_tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    and franchisee_id = nullif(current_setting('app.tenant_id', true), '')::uuid
  );

-- 0001's default privileges grant UPDATE/DELETE on new tables. Money rows are never deleted, and the audit is append-only.
revoke delete on jobs, invoices, invoice_lines, payments, refunds from app;
grant select, insert on money_audit to app;
revoke update, delete on money_audit from app;
