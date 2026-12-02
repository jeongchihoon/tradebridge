-- Landing page A/B validation (Facebook ad A vs ad B → /buyer-meeting).
-- Separate from the MVP: own `lp_` tables, no foreign keys into MVP tables, no changes to existing objects.
-- Writes happen only through the server route with the service role. Browsers (anon/authenticated) cannot
-- read or write these tables; admins can read them (RLS select policy via is_admin()).

create table lp_sessions (
  id uuid primary key,
  visitor_id uuid not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  -- UTM exactly as received (trimmed, max 200 chars), for audit
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  -- Derived experiment arm: ad_a / ad_b only when source=facebook, campaign=buyer_validation and content matches
  ad_variant text not null check (ad_variant in ('ad_a', 'ad_b', 'other_campaign', 'direct')),
  landing_path text,
  referrer_host text,
  device text check (device in ('mobile', 'tablet', 'desktop')),
  fbclid_present boolean not null default false,
  is_test boolean not null default false
);
create index lp_sessions_variant_idx on lp_sessions (ad_variant, created_at);
create index lp_sessions_visitor_idx on lp_sessions (visitor_id, created_at);

create table lp_events (
  id bigint generated always as identity primary key,
  session_id uuid not null references lp_sessions(id) on delete cascade,
  event text not null check (event in ('page_view', 'cta_click', 'form_start', 'form_error', 'application_submitted')),
  cta_location text,
  ad_variant text not null,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index lp_events_session_idx on lp_events (session_id);
create index lp_events_variant_idx on lp_events (ad_variant, event, created_at);

create table lp_applications (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references lp_sessions(id) on delete set null,
  visitor_id uuid,
  created_at timestamptz not null default now(),
  company_name text not null check (char_length(company_name) between 1 and 100),
  contact_name text not null check (char_length(contact_name) between 1 and 50),
  job_title text not null check (char_length(job_title) between 1 and 50),
  work_email text not null check (char_length(work_email) between 3 and 254),
  email_normalized text not null,
  company_key text not null,
  free_email_domain boolean not null default false,
  export_status text not null check (export_status in ('EXPORTING', 'PREPARING', 'PLANNING')),
  target_countries text[] not null check (cardinality(target_countries) between 1 and 20),
  privacy_consent boolean not null check (privacy_consent),
  privacy_policy_version text not null,
  consented_at timestamptz not null,
  -- Attribution: the arm of the session that submitted, plus the visitor's first arm and whether they saw both
  ad_variant text not null,
  first_ad_variant text not null,
  cross_exposed boolean not null default false,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  -- Data quality
  is_test boolean not null default false,
  is_duplicate boolean not null default false,
  duplicate_of uuid references lp_applications(id) on delete set null,
  status text not null default 'NEW' check (status in ('NEW', 'CONTACTED', 'QUALIFIED', 'DISQUALIFIED', 'WITHDRAWN')),
  -- Retention: deleted by the daily cron after this date (privacy notice: 1 year)
  retain_until timestamptz not null default (now() + interval '1 year')
);
create index lp_applications_email_idx on lp_applications (email_normalized);
create index lp_applications_company_idx on lp_applications (company_key);
create index lp_applications_variant_idx on lp_applications (ad_variant, created_at);
create index lp_applications_retain_idx on lp_applications (retain_until);

alter table lp_sessions enable row level security;
alter table lp_events enable row level security;
alter table lp_applications enable row level security;

-- Read: admins only. No insert/update/delete policies: only the service role (server route) writes.
create policy lp_sessions_admin_select on lp_sessions for select to authenticated using (is_admin());
create policy lp_events_admin_select on lp_events for select to authenticated using (is_admin());
create policy lp_applications_admin_select on lp_applications for select to authenticated using (is_admin());

grant all privileges on lp_sessions, lp_events, lp_applications to service_role;
revoke all on lp_sessions, lp_events, lp_applications from anon;
revoke insert, update, delete, truncate on lp_sessions, lp_events, lp_applications from authenticated;
grant select on lp_sessions, lp_events, lp_applications to authenticated;

-- Per-arm funnel excluding test traffic and duplicate applications. security_invoker: callers see only what RLS allows.
create view lp_ad_summary with (security_invoker = true) as
select
  s.ad_variant,
  count(distinct s.id) as sessions,
  count(distinct s.visitor_id) as visitors,
  count(distinct e.session_id) filter (where e.event = 'cta_click') as sessions_with_cta_click,
  count(e.id) filter (where e.event = 'cta_click') as cta_clicks,
  count(distinct e.session_id) filter (where e.event = 'form_start') as sessions_started_form,
  (select count(*) from lp_applications a where a.ad_variant = s.ad_variant and not a.is_test and not a.is_duplicate) as applications,
  (select count(*) from lp_applications a where a.ad_variant = s.ad_variant and not a.is_test and not a.is_duplicate and a.export_status = 'EXPORTING') as applications_exporting
from lp_sessions s
left join lp_events e on e.session_id = s.id
where not s.is_test
group by s.ad_variant;

grant select on lp_ad_summary to service_role, authenticated;
revoke all on lp_ad_summary from anon;
