-- Profile media and buyer distribution details for the redesigned setup.
-- Additive only: new nullable / defaulted columns. Existing rows and data are untouched.

alter table companies add column if not exists cover_url text;

alter table buyers add column if not exists logo_url text;
alter table buyers add column if not exists key_accounts text[] not null default '{}';
alter table buyers add column if not exists store_count integer check (store_count is null or store_count >= 0);
