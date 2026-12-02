-- Step-by-step setup progress after sign-up, and partners a user saved to come back to.
-- Additive only: two new tables. Existing tables and data are untouched.

create table if not exists onboarding_progress (
  id uuid primary key references profiles(id) on delete cascade,
  role user_role not null check (role in ('EXPORTER','BUYER')),
  step integer not null default 0 check (step between 0 and 5),
  done_steps text[] not null default '{}',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists onboarding_progress_updated on onboarding_progress;
create trigger onboarding_progress_updated before update on onboarding_progress for each row execute function set_updated_at();

alter table onboarding_progress enable row level security;
-- Users read their own progress; admins read all. Writes go through the server (service role) only.
create policy onboarding_progress_select on onboarding_progress for select to authenticated using (id = auth.uid() or is_admin());
grant all privileges on onboarding_progress to service_role;
grant select on onboarding_progress to authenticated;

create table if not exists saved_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('BUYER','COMPANY')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, target_id)
);
create index if not exists saved_partners_user_idx on saved_partners (user_id);

drop trigger if exists saved_partners_updated on saved_partners;
create trigger saved_partners_updated before update on saved_partners for each row execute function set_updated_at();

alter table saved_partners enable row level security;
-- Private list: only the user who saved it (and admins) can read it. Writes go through the server only.
create policy saved_partners_select on saved_partners for select to authenticated using (user_id = auth.uid() or is_admin());
grant all privileges on saved_partners to service_role;
grant select on saved_partners to authenticated;
