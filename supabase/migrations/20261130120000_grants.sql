-- Explicit table privileges.
-- Newer Supabase projects no longer auto-grant privileges on objects created in
-- `public`, so PostgREST returned 42501 even for the service role.
-- service_role: full access (server-side API after service-layer authorization).
-- authenticated: DML privileges; every row is still gated by the RLS policies in init.
-- anon: nothing.

grant usage on schema public to service_role, authenticated;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
