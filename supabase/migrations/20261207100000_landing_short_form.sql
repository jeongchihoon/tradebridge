-- Landing /buyer-meeting: shorter application form and reading-depth events (2026-12-07).
-- 1) The form now asks only company, one contact (mobile number OR email), target countries and consent.
--    Contact name, job title and export status become optional (asked on the callback); older rows keep them.
-- 2) New funnel events: section_view (detail = section id) and engaged (detail = 10s/30s/60s),
--    stored in the existing cta_location column.
-- Backwards compatible: the previous app version still inserts the full set of fields.

alter table lp_applications
  alter column contact_name drop not null,
  alter column job_title drop not null,
  alter column work_email drop not null,
  alter column email_normalized drop not null,
  alter column export_status drop not null;

alter table lp_applications
  add column if not exists contact_phone text check (contact_phone is null or char_length(contact_phone) between 9 and 30),
  add column if not exists phone_normalized text;

alter table lp_applications
  add constraint lp_applications_contact_present check (work_email is not null or contact_phone is not null);

create index if not exists lp_applications_phone_idx on lp_applications (phone_normalized);

-- Replace the event check (named by Postgres as <table>_<column>_check in 20261202100000). Any other check
-- on lp_events.event is dropped too, so the new list is the only one that applies.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'lp_events'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%page_view%'
  loop
    execute format('alter table lp_events drop constraint %I', c.conname);
  end loop;
end $$;

alter table lp_events add constraint lp_events_event_allowed check (
  event in ('page_view', 'cta_click', 'form_start', 'form_error', 'application_submitted', 'section_view', 'engaged')
);
