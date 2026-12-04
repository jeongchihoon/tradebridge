-- Company and contact verification (automatic registry lookup + work-email code). Additive only.
--   business_identities     registration details used for the official lookup; owner/admin read, server writes.
--   verification_challenges one-time work-email codes (hash only); no client access at all.
--   verification_records    + method, checked_value (the value that was checked; a later change voids it).

alter table verification_records add column if not exists method text
  check (method is null or method in ('REGISTRY_KR','REGISTRY','WORK_EMAIL','DOCUMENT','OPS'));
alter table verification_records add column if not exists checked_value text;

create table if not exists business_identities (
  id uuid primary key,                        -- = companies.id or buyers.id
  subject_type text not null check (subject_type in ('company','buyer')),
  country text not null check (char_length(country) = 2),
  registration_number text not null check (char_length(registration_number) between 4 and 40),
  representative_name text check (representative_name is null or char_length(representative_name) <= 60),
  opening_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists verification_challenges (
  id uuid primary key,
  subject_type text not null check (subject_type in ('company','buyer')),
  subject_id uuid not null,
  user_id uuid not null references profiles(id) on delete cascade,
  email text not null check (char_length(email) <= 200),
  code_hash text not null check (char_length(code_hash) = 64),
  expires_at timestamptz not null,
  attempts int not null default 0 check (attempts >= 0),
  used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists verification_challenges_user_idx on verification_challenges (user_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['business_identities','verification_challenges'] loop
    execute format('drop trigger if exists %I_updated on %I', t, t);
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

alter table business_identities enable row level security;
alter table verification_challenges enable row level security;

-- Owner and admins read their registration details; all writes go through the server (service role).
create policy business_identities_select on business_identities for select to authenticated using (
  is_admin()
  or (subject_type = 'company' and id in (select my_company_ids()))
  or (subject_type = 'buyer' and id = my_buyer_id()));
-- verification_challenges: RLS on with no policy = no access for anon/authenticated (server only).

grant all privileges on business_identities, verification_challenges to service_role;
grant select on business_identities to authenticated;
revoke all on verification_challenges from anon, authenticated;

-- verification_records: clients read only (policy verification_select). Remove direct writes so an owner
-- cannot mark their own company verified through the REST API; the server keeps service_role access.
revoke insert, update, delete on verification_records from authenticated;
