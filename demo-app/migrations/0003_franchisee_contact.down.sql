-- Reverts 0003. Permanently destroys all contact values and all contact audit rows.
drop policy if exists franchisees_update on franchisees;
revoke update (phone, address_line1, address_line2, address_city, address_region, address_postal_code,
  address_country, contact_updated_at) on franchisees from app;
drop table if exists franchisee_contact_audit;
drop index if exists franchisees_franchisor_id_idx;
drop index if exists franchisee_contact_audit_franchisee_id_idx;
alter table franchisees drop constraint if exists franchisees_address_complete;
alter table franchisees
  drop column phone,
  drop column address_line1,
  drop column address_line2,
  drop column address_city,
  drop column address_region,
  drop column address_postal_code,
  drop column address_country,
  drop column contact_updated_at;
