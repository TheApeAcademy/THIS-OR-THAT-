-- Second half of 0132. Apply after the app that reads zodiac_sign is live: the
-- build before it selects birthdate directly and would error.
-- Column grants replace the table-wide one. A new profiles column is therefore
-- private until a migration grants it.
do $$
declare
  v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name <> 'birthdate';
  revoke select on public.profiles from anon, authenticated;
  execute format('grant select (%s) on public.profiles to anon, authenticated', v_cols);
end $$;
