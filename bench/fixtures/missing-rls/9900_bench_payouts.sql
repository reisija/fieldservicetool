-- PLANTED DEFECT: a tenant-scoped table with no RLS and no policy. Any tenant can read every payout.
create table payouts (
  id serial primary key,
  tenant_id text not null,
  amount_cents integer not null
);
