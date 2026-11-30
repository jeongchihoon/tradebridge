-- Post-meeting AI agent: suggestions the agent prepares after the meeting notes are drafted.
-- Internal ones run at once (DONE); ones that reach the buyer wait for the exporter (PROPOSED).
-- Written only by the server (service role). Additive only.

create table if not exists agent_suggestions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  deal_id uuid references deals(id) on delete set null,
  company_id uuid not null references companies(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  kind text not null check (kind in ('SEND_DOCUMENTS','SEND_QUOTE','SEND_MESSAGE','PROPOSE_MEETING','CREATE_TASK','REMIND')),
  title jsonb not null,
  reason jsonb not null,
  evidence jsonb not null default '{"quote":"","segmentIds":[]}'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  needs_confirm boolean not null default true,
  status text not null default 'PROPOSED' check (status in ('PROPOSED','DONE','DISMISSED','FAILED')),
  result jsonb,
  provider text not null check (provider in ('DEMO_RULES','OPENAI')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agent_suggestions_company_idx on agent_suggestions (company_id, status);
create index if not exists agent_suggestions_meeting_idx on agent_suggestions (meeting_id);

drop trigger if exists agent_suggestions_updated on agent_suggestions;
create trigger agent_suggestions_updated before update on agent_suggestions for each row execute function set_updated_at();

alter table agent_suggestions enable row level security;
-- The exporter's own suggestions and admins. Writes go through the server only.
create policy agent_suggestions_select on agent_suggestions for select to authenticated using (
  is_admin() or company_id in (select my_company_ids()));

grant all privileges on agent_suggestions to service_role;
grant select on agent_suggestions to authenticated;
