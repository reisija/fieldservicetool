-- Tenant hierarchy: portfolio -> franchisor -> franchisee. Ancestor ids are denormalized onto child rows;
-- the composite FK stops a franchisee's portfolio_id drifting from its franchisor's.
create table portfolios (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table franchisors (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references portfolios(id),
  name text not null,
  created_at timestamptz not null default now(),
  unique (id, portfolio_id)
);

create table franchisees (
  id uuid primary key default gen_random_uuid(),
  franchisor_id uuid not null,
  portfolio_id uuid not null,
  name text not null,
  created_at timestamptz not null default now(),
  foreign key (franchisor_id, portfolio_id) references franchisors(id, portfolio_id)
);

alter table portfolios enable row level security;
alter table portfolios force row level security;
alter table franchisors enable row level security;
alter table franchisors force row level security;
alter table franchisees enable row level security;
alter table franchisees force row level security;

-- A row is visible when the tenant equals its own id or an ancestor column. nullif: after a withTenant
-- transaction ends, PGlite's single connection reports app.tenant_id as '', which must mean no tenant.
create policy portfolios_select on portfolios for select
  using (id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy franchisors_select on franchisors for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (id, portfolio_id));
create policy franchisors_insert on franchisors for insert
  with check (portfolio_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

create policy franchisees_select on franchisees for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (id, franchisor_id, portfolio_id));
create policy franchisees_insert on franchisees for insert
  with check (franchisor_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

-- 0001's default privileges grant UPDATE/DELETE; without these revokes a no-policy UPDATE succeeds on 0 rows
-- instead of failing with 42501. Portfolios are created only by scripts/seed.ts as the superuser.
revoke update, delete on portfolios, franchisors, franchisees from app;
revoke insert on portfolios from app;
