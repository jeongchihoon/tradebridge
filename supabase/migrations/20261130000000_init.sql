-- TradeBridge initial schema (Supabase / PostgreSQL 15+)
-- Conventions:
--   * snake_case columns mirror camelCase fields in src/types/domain.ts (repository maps them)
--   * nested value objects (contact, price_range, proposals, file refs) are jsonb
--   * every table has created_at / updated_at; updated_at is maintained by trigger
--   * RLS is enabled on every table. The Next.js API uses the service role after
--     server-side authorization; RLS protects any direct access with the publishable key.
-- Consolidations vs. the original table list (see docs/DATABASE.md):
--   meeting_requests + meetings  -> meetings (+ proposals jsonb)
--   meeting_participants         -> meetings.attendance + company_members / profiles.buyer_id
--   buyer_preferences            -> columns on buyers
--   product_images, documents    -> products.images / products.documents (jsonb FileRef[]) + Storage

create extension if not exists pgcrypto;

-- ─── Enums ───────────────────────────────────────────────────────────
create type user_role as enum ('EXPORTER', 'BUYER', 'ADMIN');
create type approval_status as enum ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');
create type verification_status as enum ('UNVERIFIED', 'IN_REVIEW', 'VERIFIED');
create type partner_status as enum ('NONE', 'APPLIED', 'ACTIVE', 'PAUSED');
create type meeting_status as enum ('REQUESTED','ACCEPTED','DECLINED','RESCHEDULE_REQUESTED','SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED','NO_SHOW','EXPIRED');
create type deal_stage as enum ('MEETING_DONE','QUOTE_REQUESTED','QUOTE_SENT','SAMPLE_REQUESTED','SAMPLE_SENT','NEGOTIATION','CONTRACT_REVIEW','ORDER_CONFIRMED','CLOSED');
create type reward_status as enum ('PENDING_ATTENDANCE','ELIGIBLE','APPROVED','PAID','VOID');

-- ─── Helpers ─────────────────────────────────────────────────────────
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ─── Core identity ───────────────────────────────────────────────────
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role user_role not null default 'EXPORTER',
  locale text not null default 'ko' check (locale in ('ko','en')),
  timezone text not null default 'Asia/Seoul',
  company_id uuid,
  buyer_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table companies (
  id uuid primary key default gen_random_uuid(),
  industry text not null default 'COSMETICS',
  name text not null,
  name_en text not null,
  brand_name text not null,
  logo_url text,
  description text not null default '',
  description_en text,
  location text not null default '',
  founded_year int check (founded_year between 1900 and 2100),
  website text,
  contact jsonb not null,
  product_categories text[] not null default '{}',
  current_export_countries text[] not null default '{}',
  target_countries text[] not null default '{}',
  target_channels text[] not null default '{}',
  monthly_capacity_units int check (monthly_capacity_units >= 0),
  certifications text[] not null default '{}',
  catalog_file jsonb,
  approval_status approval_status not null default 'PENDING',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table company_members (
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  member_role text not null default 'MEMBER' check (member_role in ('OWNER','MEMBER')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table buyers (
  id uuid primary key default gen_random_uuid(),
  industry text not null default 'COSMETICS',
  company_name text not null,
  country char(2) not null,
  website text,
  buyer_type text not null check (buyer_type in ('IMPORTER','DISTRIBUTOR','WHOLESALER','RETAILER','ECOMMERCE')),
  description text not null default '',
  distribution_countries text[] not null default '{}',
  channels text[] not null default '{}',
  brands_carried text[] not null default '{}',
  preferred_categories text[] not null default '{}',
  preferred_attributes text[] not null default '{}',
  price_range jsonb not null default '{"currency":"USD"}',
  moq_range jsonb not null default '{}',
  required_certifications text[] not null default '{}',
  must_have jsonb not null default '{}',
  sourcing_purpose text not null default '',
  contact jsonb not null,
  availability jsonb not null default '[]',
  language text not null default 'en' check (language in ('ko','en')),
  timezone text not null default 'UTC',
  partner_status partner_status not null default 'NONE',
  verification_status verification_status not null default 'UNVERIFIED',
  approval_status approval_status not null default 'PENDING',
  accepting_meetings boolean not null default true,
  stats jsonb not null default '{"requestsReceived":0,"responded":0,"meetingsHeld":0,"noShows":0}',
  response_deadline_hours int not null default 72 check (response_deadline_hours between 12 and 336),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table profiles add constraint profiles_company_fk foreign key (company_id) references companies(id) on delete set null;
alter table profiles add constraint profiles_buyer_fk foreign key (buyer_id) references buyers(id) on delete set null;
create unique index profiles_buyer_unique on profiles(buyer_id) where buyer_id is not null;

-- ─── Catalog ─────────────────────────────────────────────────────────
create table products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  industry text not null default 'COSMETICS',
  name text not null,
  name_en text not null,
  brand text not null,
  category text not null,
  description text not null,
  description_en text,
  key_ingredients text[] not null default '{}',
  full_ingredients text,
  differentiators text[] not null default '{}',
  volume text not null,
  unit_price numeric(12,4) check (unit_price > 0),
  price_negotiable boolean not null default false,
  currency char(3) not null default 'USD',
  moq int not null check (moq > 0),
  lead_time_days int not null check (lead_time_days > 0),
  sample_available boolean not null default true,
  target_countries text[] not null default '{}',
  certifications text[] not null default '{}',
  documents jsonb not null default '[]',
  trade_terms jsonb not null default '{"incoterms":[]}',
  images jsonb not null default '[]',
  is_public boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_company_idx on products(company_id);
create index products_public_idx on products(is_public, category);

create table favorites (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references buyers(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (buyer_id, product_id)
);

create table matches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  score int not null check (score between 0 and 100),
  reasons jsonb not null default '[]',
  source text not null check (source in ('ALGORITHM','ADMIN')),
  note text,
  status text not null default 'SUGGESTED' check (status in ('SUGGESTED','CONTACTED','DISMISSED')),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index matches_pair_idx on matches(company_id, buyer_id);

-- ─── Meetings ────────────────────────────────────────────────────────
create table meetings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  product_ids uuid[] not null default '{}',
  requested_by user_role not null check (requested_by in ('EXPORTER','BUYER')),
  requested_by_user_id uuid not null,
  message text not null,
  status meeting_status not null default 'REQUESTED',
  proposals jsonb not null default '[]',
  scheduled_at timestamptz,
  duration_min int not null default 30 check (duration_min between 15 and 180),
  respond_by timestamptz not null,
  decline_reason text,
  attendance jsonb not null default '{"exporter":null,"buyer":null}',
  started_at timestamptz,
  ended_at timestamptz,
  room_name text not null unique,
  reminder_sent_at timestamptz,
  replacement_for_meeting_id uuid references meetings(id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meetings_company_idx on meetings(company_id, status);
create index meetings_buyer_idx on meetings(buyer_id, status);
create index meetings_respond_by_idx on meetings(respond_by) where status in ('REQUESTED','RESCHEDULE_REQUESTED');
-- At most one active (non-terminal) meeting per exporter/buyer pair.
create unique index meetings_one_active_pair on meetings(company_id, buyer_id)
  where status in ('REQUESTED','ACCEPTED','RESCHEDULE_REQUESTED','SCHEDULED');

create table meeting_messages (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  sender_role user_role not null,
  sender_name text not null,
  body text not null check (char_length(body) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meeting_messages_meeting_idx on meeting_messages(meeting_id, created_at);

create table meeting_consents (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  role user_role not null check (role in ('EXPORTER','BUYER')),
  user_id text not null,
  transcription boolean not null default false,
  store_transcript boolean not null default false,
  ai_summary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (meeting_id, role)
);

create table transcripts (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  speaker_role user_role not null,
  source_lang text not null check (source_lang in ('ko','en')),
  target_lang text not null check (target_lang in ('ko','en')),
  source_text text not null,
  translated_text text not null,
  corrected_text text,
  offset_ms int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index transcripts_meeting_idx on transcripts(meeting_id, offset_ms);

create table glossary_terms (
  id uuid primary key default gen_random_uuid(),
  ko text not null,
  en text not null,
  aliases text[] not null default '{}',
  avoid text[] not null default '{}',
  description text not null default '',
  category text not null check (category in ('INGREDIENT','INDUSTRY','TRADE','CERTIFICATION','BRAND','PRODUCT','SPEC')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index glossary_terms_en_unique on glossary_terms(lower(en));

create table meeting_glossaries (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references meetings(id) on delete cascade,
  terms jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table translation_issues (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  segment_id uuid not null references transcripts(id) on delete cascade,
  type text not null,
  severity text not null check (severity in ('HIGH','MEDIUM','LOW')),
  source_value text not null,
  translated_value text not null,
  suggestion text,
  message jsonb not null,
  status text not null default 'OPEN' check (status in ('OPEN','CONFIRMED_ERROR','DISMISSED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index translation_issues_meeting_idx on translation_issues(meeting_id);

create table extracted_trade_terms (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  field text not null,
  value text not null,
  segment_ids uuid[] not null default '{}',
  source_quote text not null default '',
  confirmation jsonb not null default '{"exporter":false,"buyer":false}',
  status text not null default 'CANDIDATE' check (status in ('CANDIDATE','CONFIRMED','REJECTED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (meeting_id, field, value)
);

create table meeting_summaries (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references meetings(id) on delete cascade,
  provider text not null,
  participants text[] not null default '{}',
  held_at timestamptz not null,
  products text[] not null default '{}',
  qa jsonb not null default '[]',
  buyer_interests jsonb not null default '[]',
  discussed_terms jsonb not null default '{}',
  agreed jsonb not null default '[]',
  open jsonb not null default '[]',
  sample_requested boolean,
  quote_requested boolean,
  follow_up_meeting_needed boolean,
  follow_ups jsonb not null default '[]',
  status text not null default 'DRAFT' check (status in ('DRAFT','APPROVED')),
  approved_by text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Deals ───────────────────────────────────────────────────────────
create table deals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  product_ids uuid[] not null default '{}',
  meeting_ids uuid[] not null default '{}',
  title text not null,
  stage deal_stage not null default 'MEETING_DONE',
  closed_reason text check (closed_reason in ('WON','LOST')),
  key_terms jsonb not null default '{}',
  files jsonb not null default '[]',
  order_confirmed_by text[] not null default '{}',
  estimated_value_usd numeric(14,2),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (stage <> 'CLOSED' or closed_reason is not null),
  -- ORDER_CONFIRMED requires explicit confirmation by both parties
  check (stage <> 'ORDER_CONFIRMED' or (order_confirmed_by @> array['EXPORTER','BUYER']))
);
create index deals_company_idx on deals(company_id, stage);
create index deals_buyer_idx on deals(buyer_id, stage);

create table deal_activities (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id) on delete cascade,
  actor_role user_role not null,
  actor_name text not null,
  type text not null check (type in ('STAGE_CHANGE','NOTE','QUOTE','SAMPLE','FILE','TERMS')),
  from_stage deal_stage,
  to_stage deal_stage,
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deal_activities_deal_idx on deal_activities(deal_id, created_at desc);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid references deals(id) on delete cascade,
  meeting_id uuid references meetings(id) on delete cascade,
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  title text not null,
  owner_role user_role not null,
  due_date timestamptz,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (deal_id is not null or meeting_id is not null)
);

create table sample_requests (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid references deals(id) on delete set null,
  product_id uuid not null references products(id) on delete cascade,
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  quantity int not null check (quantity between 1 and 1000),
  shipping_address text not null,
  note text,
  status text not null default 'REQUESTED' check (status in ('REQUESTED','APPROVED','SHIPPED','DELIVERED','DECLINED')),
  tracking_no text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table quotation_requests (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid references deals(id) on delete set null,
  product_id uuid not null references products(id) on delete cascade,
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  quantity int not null check (quantity > 0),
  target_price numeric(12,4),
  currency char(3) not null,
  incoterm text not null,
  destination text not null,
  note text,
  status text not null default 'REQUESTED' check (status in ('REQUESTED','QUOTED','ACCEPTED','DECLINED')),
  quoted_unit_price numeric(12,4),
  quoted_lead_time_days int,
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Rewards / notifications / platform ──────────────────────────────
create table rewards (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references buyers(id) on delete cascade,
  meeting_id uuid not null unique references meetings(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 0),
  currency char(3) not null,
  status reward_status not null default 'PENDING_ATTENDANCE',
  approved_by uuid,
  paid_at timestamptz,
  payment_reference text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'PAID' or (payment_reference is not null and paid_at is not null))
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_role user_role not null,
  recipient_id text not null, -- company id, buyer id, or 'admin'
  type text not null,
  title jsonb not null,
  body jsonb not null,
  link text,
  read boolean not null default false,
  email jsonb not null default '{"status":"NOT_SENT"}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_recipient_idx on notifications(recipient_role, recipient_id, created_at desc);

create table platform_settings (
  id text primary key check (id = 'global'),
  matching_weights jsonb not null,
  reward_policy jsonb not null,
  default_response_hours int not null default 72,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table usage_logs (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  actor_id text not null,
  meeting_id uuid,
  units int not null default 1,
  provider text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index usage_logs_actor_idx on usage_logs(actor_id, kind, created_at desc);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_role user_role not null,
  actor_id text not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs(created_at desc);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','companies','company_members','buyers','products','favorites','matches','meetings','meeting_messages','meeting_consents','transcripts','glossary_terms','meeting_glossaries','translation_issues','extracted_trade_terms','meeting_summaries','deals','deal_activities','tasks','sample_requests','quotation_requests','rewards','notifications','platform_settings','usage_logs','audit_logs'] loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- ─── Auth integration ────────────────────────────────────────────────
-- New auth user → profile. Role comes from sign-up metadata but ADMIN is never accepted.
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'EXPORTER');
begin
  if r not in ('EXPORTER','BUYER') then r := 'EXPORTER'; end if;
  insert into profiles (id, email, full_name, role, locale, timezone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), r::user_role,
          case when r = 'BUYER' then 'en' else 'ko' end, case when r = 'BUYER' then 'UTC' else 'Asia/Seoul' end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Users may edit their own profile but never role / company_id / buyer_id (server/service role only).
create or replace function guard_profile_privileges() returns trigger language plpgsql as $$
begin
  -- auth.uid() is null for the SQL editor / migrations (trusted operators); service_role is the API server.
  if auth.uid() is not null and coalesce(auth.role(), '') <> 'service_role' and
     (new.role is distinct from old.role or new.company_id is distinct from old.company_id or new.buyer_id is distinct from old.buyer_id) then
    raise exception 'role/company/buyer can only be changed by the server';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on profiles for each row execute function guard_profile_privileges();

-- RLS helper functions (security definer to avoid recursive policy evaluation)
create or replace function current_role_name() returns user_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() $$;
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'ADMIN' from profiles where id = auth.uid()), false) $$;
create or replace function my_company_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select company_id from profiles where id = auth.uid() and company_id is not null
  union select company_id from company_members where user_id = auth.uid() $$;
create or replace function my_buyer_id() returns uuid language sql stable security definer set search_path = public as $$
  select buyer_id from profiles where id = auth.uid() $$;
create or replace function is_party(c uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select c in (select my_company_ids()) or b = my_buyer_id() $$;
create or replace function is_meeting_party(m uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from meetings where id = m and is_party(company_id, buyer_id)) $$;

-- ─── Row Level Security ──────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['profiles','companies','company_members','buyers','products','favorites','matches','meetings','meeting_messages','meeting_consents','transcripts','glossary_terms','meeting_glossaries','translation_issues','extracted_trade_terms','meeting_summaries','deals','deal_activities','tasks','sample_requests','quotation_requests','rewards','notifications','platform_settings','usage_logs','audit_logs'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- profiles: own row (+ admin)
create policy profiles_select on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- companies: approved companies are public to signed-in users; members see/edit their own
create policy companies_select on companies for select to authenticated using (approval_status = 'APPROVED' or id in (select my_company_ids()) or is_admin());
create policy companies_update on companies for update to authenticated using (id in (select my_company_ids())) with check (id in (select my_company_ids()));
create policy company_members_select on company_members for select to authenticated using (user_id = auth.uid() or is_admin());

-- buyers: approved buyers visible to signed-in users; the buyer edits own profile
create policy buyers_select on buyers for select to authenticated using (approval_status = 'APPROVED' or id = my_buyer_id() or is_admin());
create policy buyers_update on buyers for update to authenticated using (id = my_buyer_id()) with check (id = my_buyer_id());

-- products: PUBLIC info = is_public products of approved companies; private products only to owner/admin
create policy products_select on products for select to authenticated using (
  (is_public and company_id in (select id from companies where approval_status = 'APPROVED')) or company_id in (select my_company_ids()) or is_admin());
create policy products_write on products for all to authenticated using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));

create policy favorites_own on favorites for all to authenticated using (buyer_id = my_buyer_id()) with check (buyer_id = my_buyer_id());
create policy matches_select on matches for select to authenticated using (is_party(company_id, buyer_id) or is_admin());

-- meetings and everything inside them: participants only (+ admin read)
create policy meetings_select on meetings for select to authenticated using (is_party(company_id, buyer_id) or is_admin());
create policy meeting_messages_select on meeting_messages for select to authenticated using (is_meeting_party(meeting_id) or is_admin());
create policy meeting_consents_select on meeting_consents for select to authenticated using (is_meeting_party(meeting_id) or is_admin());
create policy transcripts_select on transcripts for select to authenticated using (is_meeting_party(meeting_id));
create policy meeting_glossaries_select on meeting_glossaries for select to authenticated using (is_meeting_party(meeting_id));
create policy translation_issues_select on translation_issues for select to authenticated using (is_meeting_party(meeting_id));
create policy extracted_terms_select on extracted_trade_terms for select to authenticated using (is_meeting_party(meeting_id));
create policy meeting_summaries_select on meeting_summaries for select to authenticated using (is_meeting_party(meeting_id) or is_admin());

-- deals & related private trade information: the two parties only (+ admin read)
create policy deals_select on deals for select to authenticated using (is_party(company_id, buyer_id) or is_admin());
create policy deal_activities_select on deal_activities for select to authenticated using (exists (select 1 from deals d where d.id = deal_id and (is_party(d.company_id, d.buyer_id) or is_admin())));
create policy tasks_select on tasks for select to authenticated using (is_party(company_id, buyer_id) or is_admin());
create policy samples_select on sample_requests for select to authenticated using (is_party(company_id, buyer_id) or is_admin());
create policy quotes_select on quotation_requests for select to authenticated using (is_party(company_id, buyer_id) or is_admin());

create policy rewards_select on rewards for select to authenticated using (buyer_id = my_buyer_id() or is_admin());
create policy notifications_select on notifications for select to authenticated using (
  (recipient_role = 'EXPORTER' and recipient_id in (select c::text from my_company_ids() c)) or
  (recipient_role = 'BUYER' and recipient_id = my_buyer_id()::text) or
  (recipient_role = 'ADMIN' and is_admin()));
create policy notifications_mark_read on notifications for update to authenticated using (
  (recipient_role = 'EXPORTER' and recipient_id in (select c::text from my_company_ids() c)) or
  (recipient_role = 'BUYER' and recipient_id = my_buyer_id()::text) or (recipient_role = 'ADMIN' and is_admin()));

create policy glossary_select on glossary_terms for select to authenticated using (true);
create policy settings_select on platform_settings for select to authenticated using (true);
create policy usage_admin on usage_logs for select to authenticated using (is_admin());
create policy audit_admin on audit_logs for select to authenticated using (is_admin());
-- No INSERT/UPDATE/DELETE policies elsewhere: writes go through the server (service role) after authorization.

-- ─── Storage ─────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tradebridge-files', 'tradebridge-files', false, 10485760, array['application/pdf','image/png','image/jpeg']),
       ('tradebridge-files-public', 'tradebridge-files-public', true, 10485760, array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do nothing;
-- Uploads go through /api/uploads (service role). Private documents are served via signed URLs.

-- ─── Defaults ────────────────────────────────────────────────────────
insert into platform_settings (id, matching_weights, reward_policy, default_response_hours) values (
  'global',
  '{"category":30,"country":20,"priceMoq":20,"channel":15,"engagement":10,"certification":5}',
  '{"enabled":true,"amountPerMeeting":50,"currency":"USD","requireBothAttendance":true,"responseGuaranteeEnabled":false}',
  72
) on conflict (id) do nothing;

-- Promote an admin manually (never via the app):
--   update profiles set role = 'ADMIN' where email = 'ops@your-company.com';
