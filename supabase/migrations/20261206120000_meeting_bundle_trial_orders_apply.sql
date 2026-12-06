-- Applies 20261204150000_meeting_bundle_trial_orders with one fix (2026-12-06, Claude Code).
-- That file cannot run on any database: its hand-named constraint "products_trial_minimum_check" has the same
-- name PostgreSQL gives the inline check on products.trial_minimum, so the whole transaction fails (42710) and
-- nothing is applied (checked on the production project: none of its columns exist). Migrations are add-only, so
-- the original file is left as it is and this file carries the same statements with that constraint renamed to
-- "products_trial_minimum_supply_check". Run this file instead of 20261204150000 on a database that lacks it.

begin;

alter table public.products
  add column trial_supply text check (trial_supply in ('AVAILABLE', 'NEGOTIABLE', 'UNAVAILABLE')),
  add column trial_minimum integer check (trial_minimum between 1 and 10000000),
  add constraint products_trial_minimum_supply_check check (trial_minimum is null or trial_supply is not distinct from 'AVAILABLE');

alter table public.buyer_demands
  add column order_purpose text check (order_purpose in ('SAMPLE', 'TRIAL', 'STANDARD')),
  add column trial_quantity_limit integer check (trial_quantity_limit between 1 and 10000000),
  add constraint buyer_demands_trial_limit_check check (trial_quantity_limit is null or order_purpose is not distinct from 'TRIAL');

alter table public.meetings
  add column bundle_payment text check (bundle_payment in ('PENDING', 'PAID', 'SIMULATED')),
  add column bundle_payment_digest text,
  add constraint meetings_bundle_payment_digest_check check (
    case when bundle_payment = 'PAID' then
      bundle_payment_digest is not null and bundle_payment_digest ~ '^[a-f0-9]{64}$'
    else bundle_payment_digest is null end
  );

create unique index meetings_bundle_payment_once on public.meetings(bundle_payment_digest)
  where bundle_payment_digest is not null;

-- Keep the tables' existing RLS, grants and updated_at triggers. Draft
-- requests awaiting payment are visible to the requesting side and admins.
drop policy meetings_select on public.meetings;
create policy meetings_select on public.meetings for select to authenticated using (
  public.is_admin() or case when bundle_payment = 'PENDING'
    then (requested_by = 'EXPORTER' and company_id in (select public.my_company_ids()))
      or (requested_by = 'BUYER' and buyer_id = public.my_buyer_id())
    else public.is_party(company_id, buyer_id)
  end
);

-- Related records must remain inaccessible through a direct client query
-- until the pending bundle has been released.
create or replace function public.is_meeting_party(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.meetings
    where id = m and bundle_payment is distinct from 'PENDING'
      and public.is_party(company_id, buyer_id)
  )
$$;

-- Existing tables keep their updated_at triggers and RLS. Reaffirm the
-- privileges needed by existing service and authenticated reads.
grant select, insert, update, delete on public.products, public.buyer_demands, public.meetings to authenticated;
grant all on public.products, public.buyer_demands, public.meetings to service_role;
grant execute on function public.is_meeting_party(uuid) to authenticated, service_role;

commit;
