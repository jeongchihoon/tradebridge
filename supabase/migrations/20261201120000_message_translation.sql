-- Messages between exporter and buyer are stored with a translation into the recipient's language.
-- The original stays in `body`. Additive only.
alter table meeting_messages add column if not exists translation jsonb;
