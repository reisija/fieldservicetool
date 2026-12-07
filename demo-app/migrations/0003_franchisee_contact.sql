-- Location contact details (A9). Every new column carries a data class tag at the end of its line; a test parses them.
alter table franchisees add column phone text constraint franchisees_phone_e164 check (phone ~ '^\+[1-9][0-9]{1,14}$'); -- class: pii
alter table franchisees add column address_line1 text; -- class: pii
alter table franchisees add column address_line2 text; -- class: pii
alter table franchisees add column address_city text; -- class: pii
alter table franchisees add column address_region text; -- class: pii
alter table franchisees add column address_postal_code text; -- class: pii
alter table franchisees add column address_country char(2) constraint franchisees_country_iso2 check (address_country ~ '^[A-Z]{2}$'); -- class: pii
alter table franchisees add column contact_updated_at timestamptz; -- class: internal

-- The address is all-or-none; line2 is optional but needs line1.
alter table franchisees add constraint franchisees_address_complete check (
  (
    (address_line1 is null and address_city is null and address_region is null
      and address_postal_code is null and address_country is null)
    or
    (address_line1 is not null and address_city is not null and address_region is not null
      and address_postal_code is not null and address_country is not null)
  )
  and (address_line2 is null or address_line1 is not null)
);

-- Table-level UPDATE stays revoked (0002); app may update only the contact columns.
grant update (phone, address_line1, address_line2, address_city, address_region, address_postal_code,
  address_country, contact_updated_at) on franchisees to app;

-- Only the location and its franchisor may edit; the portfolio reads but never writes.
create policy franchisees_update on franchisees for update
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (id, franchisor_id))
  with check (nullif(current_setting('app.tenant_id', true), '')::uuid in (id, franchisor_id));

-- Append-only audit of contact edits. Holds field names only, never contact values.
create table franchisee_contact_audit (
  id uuid primary key default gen_random_uuid(), -- class: internal
  franchisee_id uuid not null references franchisees(id), -- class: internal
  franchisor_id uuid not null, -- class: internal
  portfolio_id uuid not null, -- class: internal
  actor_tenant_id uuid not null, -- class: internal
  action text not null check (action in ('set', 'clear')), -- class: internal
  changed_fields text[] not null, -- class: internal
  at timestamptz not null default now() -- class: internal
);

alter table franchisee_contact_audit enable row level security;
alter table franchisee_contact_audit force row level security;

create policy franchisee_contact_audit_select on franchisee_contact_audit for select
  using (nullif(current_setting('app.tenant_id', true), '')::uuid in (franchisee_id, franchisor_id, portfolio_id));
create policy franchisee_contact_audit_insert on franchisee_contact_audit for insert
  with check (
    actor_tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    and exists (
      select 1 from franchisees f
      where f.id = franchisee_contact_audit.franchisee_id
        and f.franchisor_id = franchisee_contact_audit.franchisor_id
        and f.portfolio_id = franchisee_contact_audit.portfolio_id
    )
  );

-- 0001's default privileges grant UPDATE/DELETE on new tables; the audit is append-only.
grant select, insert on franchisee_contact_audit to app;
revoke update, delete on franchisee_contact_audit from app;

create index franchisees_franchisor_id_idx on franchisees (franchisor_id);
create index franchisee_contact_audit_franchisee_id_idx on franchisee_contact_audit (franchisee_id);
