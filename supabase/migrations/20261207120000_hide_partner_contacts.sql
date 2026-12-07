-- Contact details stay inside TradeBridge (user decision 2026-12-07).
-- companies.contact and buyers.contact (email, phone) are kept for the owner and the team, but a signed-in
-- user must not read another party's contact straight from the database with their own session.
--
-- The app reads these tables only through the server (service role), which is not affected, and the API
-- removes other parties' contacts from every response (src/lib/services/contact-privacy.ts).
-- Here: signed-in and anonymous clients lose SELECT on the `contact` column; every other column stays readable
-- under the existing RLS policies. Built from information_schema so it covers whatever columns exist now.

begin;

do $$
declare
  t text;
  cols text;
begin
  foreach t in array array['companies', 'buyers'] loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into cols
      from information_schema.columns
     where table_schema = 'public' and table_name = t and column_name <> 'contact';
    execute format('revoke select on public.%I from anon, authenticated', t);
    execute format('grant select (%s) on public.%I to authenticated', cols, t);
  end loop;
end $$;

commit;
