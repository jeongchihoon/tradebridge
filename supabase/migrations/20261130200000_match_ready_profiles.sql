-- Match-ready profiles, buyer demand, verification records, meeting feedback.
-- Spec: minimal sign-up (all new columns optional), demand managed apart from the profile,
-- per-item verification with source/date, and ops metrics. Additive only.

-- ─── Companies: optional match-ready details ─────────────────────────
alter table companies
  add column if not exists business_type text check (business_type in ('BRAND_OWNER','MANUFACTURER','DISTRIBUTOR')),
  add column if not exists catalog_url text,
  add column if not exists moq_negotiable boolean,
  add column if not exists sample_available boolean,
  add column if not exists sales_track_record text,
  add column if not exists exclusive_territories jsonb not null default '[]'::jsonb,
  add column if not exists registration_readiness jsonb not null default '[]'::jsonb,
  add column if not exists preferred_buyer_types text[] not null default '{}',
  add column if not exists visibility jsonb,
  add column if not exists field_origins jsonb;

-- ─── Buyers: agent type + purchasing details ─────────────────────────
alter table buyers drop constraint if exists buyers_buyer_type_check;
alter table buyers add constraint buyers_buyer_type_check
  check (buyer_type in ('IMPORTER','DISTRIBUTOR','WHOLESALER','RETAILER','ECOMMERCE','AGENT'));
alter table buyers
  add column if not exists purchases_directly boolean,
  add column if not exists ordering_entity text,
  add column if not exists purchase_timing text check (purchase_timing in ('NOW','WITHIN_3M','WITHIN_6M','UNDECIDED')),
  add column if not exists import_track_record text,
  add column if not exists company_deck jsonb,
  add column if not exists visibility jsonb,
  add column if not exists field_origins jsonb;

-- ─── Meetings: metrics ──────────────────────────────────────────────
alter table meetings
  add column if not exists confirmed_at timestamptz,
  add column if not exists ops_cost_usd numeric(10,2) check (ops_cost_usd is null or ops_cost_usd >= 0);

-- ─── Buyer demand (current sourcing needs) ───────────────────────────
create table if not exists buyer_demands (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references buyers(id) on delete cascade,
  title text not null,
  categories text[] not null default '{}',
  countries text[] not null default '{}',
  channels text[] not null default '{}',
  price_range jsonb not null default '{"currency":"USD"}'::jsonb,
  quantity jsonb not null default '{}'::jsonb,
  quantity_undecided boolean not null default false,
  timing text check (timing in ('NOW','WITHIN_3M','WITHIN_6M','UNDECIDED')),
  required_certifications text[] not null default '{}',
  notes text not null default '',
  status text not null default 'ACTIVE' check (status in ('ACTIVE','PAUSED','CLOSED')),
  last_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists buyer_demands_buyer_idx on buyer_demands (buyer_id, status);

-- ─── Verification records (per item, with source and date) ───────────
create table if not exists verification_records (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('company','buyer')),
  subject_id uuid not null,
  item text not null check (item in ('BUSINESS_EXISTS','CONTACT_AFFILIATION','OFFICIAL_WEBSITE','SALES_CHANNELS','BRANDS_CARRIED','DISTRIBUTION_RIGHTS','DECISION_MAKER','OPEN_TO_NEW_BRANDS')),
  status text not null check (status in ('SELF_REPORTED','EVIDENCE_SUBMITTED','VERIFIED','NEEDS_CHECK','UNVERIFIED')),
  source text not null default '',
  evidence jsonb not null default '[]'::jsonb,
  note text,
  checked_at timestamptz,
  checked_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_type, subject_id, item)
);
create index if not exists verification_subject_idx on verification_records (subject_type, subject_id);

-- ─── Meeting feedback ───────────────────────────────────────────────
create table if not exists meeting_feedback (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  role text not null check (role in ('EXPORTER','BUYER')),
  user_id text not null,
  meeting_held boolean not null,
  match_fit int check (match_fit between 1 and 5),
  translation_quality int check (translation_quality between 1 and 5),
  translation_problems text not null default '',
  comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (meeting_id, role)
);

-- ─── updated_at triggers ────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['buyer_demands','verification_records','meeting_feedback'] loop
    execute format('drop trigger if exists %I_updated on %I', t, t);
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- ─── RLS ────────────────────────────────────────────────────────────
alter table buyer_demands enable row level security;
alter table verification_records enable row level security;
alter table meeting_feedback enable row level security;

-- Demand: the buyer and admins; signed-in users may read ACTIVE demand of approved buyers (needed for matching).
create policy buyer_demands_select on buyer_demands for select to authenticated using (
  buyer_id = my_buyer_id() or is_admin()
  or (status = 'ACTIVE' and buyer_id in (select id from buyers where approval_status = 'APPROVED')));
create policy buyer_demands_write on buyer_demands for all to authenticated using (buyer_id = my_buyer_id()) with check (buyer_id = my_buyer_id());

-- Verification: subject owner and admins read; only the server (service role) writes. Evidence files stay in the private bucket.
create policy verification_select on verification_records for select to authenticated using (
  is_admin()
  or (subject_type = 'company' and subject_id in (select my_company_ids()))
  or (subject_type = 'buyer' and subject_id = my_buyer_id()));

-- Feedback: the meeting parties and admins.
create policy meeting_feedback_select on meeting_feedback for select to authenticated using (
  is_admin() or meeting_id in (select id from meetings where is_party(company_id, buyer_id)));

-- ─── Grants (newer Supabase does not auto-grant) ────────────────────
grant all privileges on buyer_demands, verification_records, meeting_feedback to service_role;
grant select, insert, update, delete on buyer_demands, verification_records, meeting_feedback to authenticated;
