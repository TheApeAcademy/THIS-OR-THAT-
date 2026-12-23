-- PRIVACY: profiles are publicly readable, and that included birthdate, for an
-- app used from age 13. The app only ever needed the star sign on other
-- people's cards, so publish that (and only while the owner shows it) and take
-- birthdate away from the API. Deploy together with the app code that reads
-- zodiac_sign; the older build selects birthdate and would error.
create or replace function public.zodiac_name(p_birthdate date)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_birthdate is null then null
    when md >= 1222 or md <= 119 then 'Capricorn'
    when md <= 218 then 'Aquarius'
    when md <= 320 then 'Pisces'
    when md <= 419 then 'Aries'
    when md <= 520 then 'Taurus'
    when md <= 620 then 'Gemini'
    when md <= 722 then 'Cancer'
    when md <= 822 then 'Leo'
    when md <= 922 then 'Virgo'
    when md <= 1022 then 'Libra'
    when md <= 1121 then 'Scorpio'
    else 'Sagittarius' end
  from (select (extract(month from p_birthdate) * 100 + extract(day from p_birthdate))::int as md) d
$$;

alter table public.profiles add column if not exists zodiac_sign text
  generated always as (case when show_zodiac then public.zodiac_name(birthdate) end) stored;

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

create or replace function public.get_my_birthdate()
returns date language sql stable security definer set search_path = '' as $$
  select birthdate from public.profiles where id = auth.uid()
$$;
revoke execute on function public.get_my_birthdate() from public, anon;
grant execute on function public.get_my_birthdate() to authenticated;
